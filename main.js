// Electron main process: window, WebHID permission and firmware flashing (WB32-DFU)
const { app, BrowserWindow, session, Menu, ipcMain, Tray, nativeImage, nativeTheme, powerMonitor, screen, dialog } = require('electron');
const { trayImage } = require('./tray-icons');
const os = require('os');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const VID = 0x320f;            // Glorious
const VIA_USAGE_PAGE = 0xff60; // QMK Raw HID

// ---------- Firmware flash ----------
const res = (...p) => path.join(app.isPackaged ? process.resourcesPath : __dirname, 'resources', ...p);
const TOOL = () => res('tools', 'wb32-dfu-updater_cli.exe');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function runTool(args, onData) {
  return new Promise((resolve) => {
    let out = '';
    const p = spawn(TOOL(), args, { windowsHide: true });
    const h = (d) => { out += d.toString(); if (onData) onData(d.toString()); };
    p.stdout.on('data', h); p.stderr.on('data', h);
    p.on('error', (e) => resolve({ code: -1, out: String(e) }));
    p.on('close', (code) => resolve({ code, out }));
  });
}
const dfuPresent = async () => (await runTool(['-l'])).out.includes('Found DFU');

function manifest() {
  const m = JSON.parse(fs.readFileSync(res('firmware', 'manifest.json'), 'utf8'));
  const bin = res('firmware', path.basename(m.file)); // only files from the program folder
  return { ...m, bin, size: fs.existsSync(bin) ? fs.statSync(bin).size : 0 };
}

let flashing = false;
ipcMain.handle('fw:info', () => {
  try { const m = manifest(); return { ok: true, version: m.version, size: m.size, notes: m.notes, tool: fs.existsSync(TOOL()) }; }
  catch (e) { return { ok: false, error: String(e) }; }
});
ipcMain.handle('fw:dfu', () => dfuPresent());
ipcMain.handle('fw:flash', async (event, opts = {}) => {
  if (flashing) return { ok: false, error: 'A flash is already in progress.' };
  flashing = true;
  const send = (stage, text = '') => { if (!event.sender.isDestroyed()) event.sender.send('fw:progress', { stage, text }); };
  try {
    const m = manifest();
    if (!fs.existsSync(TOOL())) return { ok: false, error: 'Flash tool is missing (resources/tools).' };
    if (m.size < 4096 || m.size > 120 * 1024) return { ok: false, error: 'The firmware file is invalid.' };

    send('waiting');
    const deadline = Date.now() + (opts.timeoutMs || 90000);
    while (!(await dfuPresent())) {
      if (Date.now() > deadline) return { ok: false, error: 'The keyboard did not enter flash mode.' };
      await sleep(500);
    }
    send('writing');
    const w = await runTool(['-D', m.bin], (t) => send('log', t));
    if (w.code !== 0 || !w.out.includes('Download completed')) return { ok: false, error: 'Writing failed. The keyboard stays in flash mode – simply repeat the process.\n' + w.out };
    send('reset');
    const r = await runTool(['-R'], (t) => send('log', t));
    if (r.code !== 0) return { ok: false, error: 'Restarting the keyboard failed. Replug the USB cable.\n' + r.out };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  } finally { flashing = false; }
});

// ---------- Settings ----------
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
const DEFAULTS = { closeToTray: true, autostart: false, startHidden: false };
let settings = { ...DEFAULTS };
const loadSettings = () => { try { settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; } catch { /* defaults */ } };
const saveSettings = () => { try { fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); } catch { /* ignore */ } };
const applyAutostart = () => { if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!settings.autostart, args: ['--hidden'] }); };
ipcMain.handle('settings:get', () => settings);
ipcMain.handle('settings:set', (_e, patch) => {
  for (const k of Object.keys(DEFAULTS)) if (typeof patch[k] === 'boolean') settings[k] = patch[k];
  saveSettings(); applyAutostart(); return settings;
});

// ---------- Detect the active program (Windows) ----------
let fgProc = null, lastFg = '';
function startForegroundWatcher() {
  if (process.platform !== 'win32' || fgProc) return;
  const script = res('tools', 'fgwatch.ps1');
  if (!fs.existsSync(script)) return;
  fgProc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script], { windowsHide: true });
  let buf = '';
  fgProc.stdout.on('data', (d) => {
    buf += d.toString(); let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const name = buf.slice(0, i).trim().toLowerCase(); buf = buf.slice(i + 1); lastFg = name;
      for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send('fg:changed', name);
    }
  });
  fgProc.on('exit', () => { fgProc = null; if (!quitting) setTimeout(startForegroundWatcher, 3000); });
}
ipcMain.handle('fg:current', () => lastFg);
ipcMain.handle('proc:list', () => new Promise((resolve) => {
  const cmd = "Get-Process | Where-Object { $_.MainWindowTitle } | Select-Object ProcessName,MainWindowTitle | ConvertTo-Json -Compress";
  const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.on('error', () => resolve([])); 
  p.on('close', () => { try { const j = JSON.parse(out); resolve((Array.isArray(j) ? j : [j]).map((x) => ({ name: String(x.ProcessName).toLowerCase(), title: x.MainWindowTitle }))); } catch { resolve([]); } });
}));

// ---------- Integrations: audio, load, power state ----------
const broadcast = (ch, payload) => { for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send(ch, payload); };

let audioProc = null;
function startAudio() {
  if (process.platform !== 'win32' || audioProc) return;
  const script = res('tools', 'audio.ps1'); if (!fs.existsSync(script)) return;
  audioProc = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script], { windowsHide: true });
  let buf = '';
  audioProc.stdout.on('data', (d) => {
    buf += d.toString(); let i;
    while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); try { broadcast('audio:state', JSON.parse(line)); } catch { /* incomplete line */ } }
  });
  audioProc.on('exit', () => { audioProc = null; });
}
function stopAudio() { if (audioProc) { try { audioProc.kill(); } catch { /* ignore */ } audioProc = null; } }

let metricsTimer = null, lastCpu = null, gpuTick = 0, gpuValue = null, gpuAvailable = true;
const cpuTimes = () => os.cpus().reduce((a, c) => { const t = c.times; a.idle += t.idle; a.total += t.user + t.nice + t.sys + t.idle + t.irq; return a; }, { idle: 0, total: 0 });
function readGpu() {
  if (!gpuAvailable) return;
  let out = ''; const p = spawn('nvidia-smi', ['--query-gpu=utilization.gpu', '--format=csv,noheader,nounits'], { windowsHide: true });
  p.stdout.on('data', (d) => (out += d)); p.on('error', () => { gpuAvailable = false; gpuValue = null; });
  p.on('close', (code) => { if (code === 0) { const v = parseInt(out.split('\n')[0], 10); gpuValue = Number.isNaN(v) ? null : v; } else if (code !== null) gpuAvailable = false; });
}
function startMetrics() {
  if (metricsTimer) return; lastCpu = cpuTimes();
  metricsTimer = setInterval(() => {
    const now = cpuTimes(), dt = now.total - lastCpu.total, di = now.idle - lastCpu.idle; lastCpu = now;
    const cpu = dt > 0 ? Math.round((1 - di / dt) * 100) : 0, ram = Math.round((1 - os.freemem() / os.totalmem()) * 100);
    if (gpuTick++ % 2 === 0) readGpu();
    broadcast('metrics', { cpu, ram, gpu: gpuValue });
  }, 1000);
}
function stopMetrics() { if (metricsTimer) { clearInterval(metricsTimer); metricsTimer = null; } }

let powerTimer = null, powerBound = false;
function startPower() {
  if (!powerBound) {
    powerBound = true;
    for (const ev of ['lock-screen', 'unlock-screen', 'suspend', 'resume']) powerMonitor.on(ev, () => broadcast('power:event', ev));
  }
  if (!powerTimer) powerTimer = setInterval(() => broadcast('power:idle', powerMonitor.getSystemIdleTime()), 1000);
}
function stopPower() { if (powerTimer) { clearInterval(powerTimer); powerTimer = null; } }

ipcMain.handle('integrations:need', (_e, need = {}) => {
  need.audio ? startAudio() : stopAudio(); need.metrics ? startMetrics() : stopMetrics(); need.power ? startPower() : stopPower();
  return { gpu: gpuAvailable };
});

// ---------- Window & tray ----------
let win = null, tray = null, quitting = false, trayProfile = '';
const iconFile = (n) => nativeImage.createFromPath(res(n));

function showWindow() { if (!win || win.isDestroyed()) createWindow(); else { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } }
async function updateTrayIcon() { try { if (tray) tray.setImage(await trayImage(res())); } catch { /* keep the icon as it is */ } }
function buildTray() {
  if (tray) return;
  tray = new Tray(nativeImage.createEmpty()); updateTrayIcon(); nativeTheme.on('updated', updateTrayIcon);
  tray.setToolTip('PXKeys'); tray.on('click', showWindow);
  refreshTray();
}
let trayInfo = null;
const sendAction = (a) => { if (win && !win.isDestroyed()) win.webContents.send('tray:action', a); };
function refreshTray() {
  if (!tray) return;
  const t = trayInfo, L = { open: 'Open PXKeys', profile: 'Profile', auto: 'Switch automatically by program', brightness: 'Brightness', light: 'Lighting on/off', active: 'Active profile: {name}', none: 'No profile active', quit: 'Quit', ...(t && t.labels) }, tpl = [{ label: L.open, click: showWindow }, { type: 'separator' }];
  if (t && t.profiles && t.profiles.length) {
    tpl.push({ label: L.profile, enabled: false });
    for (const p of t.profiles) tpl.push({ label: p.name, type: 'radio', checked: p.id === t.activeId, enabled: t.connected, click: () => sendAction({ t: 'profile', id: p.id }) });
    tpl.push({ type: 'separator' });
    tpl.push({ label: L.auto, type: 'checkbox', checked: !!t.auto, click: () => sendAction({ t: 'auto' }) });
    tpl.push({ label: L.brightness, enabled: t.connected, submenu: [100, 75, 50, 25].map((v) => ({ label: `${v} %`, type: 'radio', checked: t.brightness != null && Math.abs(t.brightness - v) < 6, click: () => sendAction({ t: 'bri', v }) })) });
    tpl.push({ label: L.light, enabled: t.connected, click: () => sendAction({ t: 'light' }) });
  } else tpl.push({ label: trayProfile ? L.active.replace('{name}', trayProfile) : L.none, enabled: false });
  tpl.push({ type: 'separator' }, { label: L.quit, click: () => { quitting = true; app.quit(); } });
  tray.setContextMenu(Menu.buildFromTemplate(tpl));
  tray.setToolTip(trayProfile ? `PXKeys – ${trayProfile}` : 'PXKeys');
}
ipcMain.on('tray:profile', (_e, name) => { trayProfile = String(name || ''); refreshTray(); });
ipcMain.on('tray:state', (_e, s) => { trayInfo = s && typeof s === 'object' ? s : null; refreshTray(); });
ipcMain.on('app:show', showWindow);

// Remember window size and position (only if the saved area is still on a screen)
const winStateFile = () => path.join(app.getPath('userData'), 'window.json');
function loadWinState() {
  try {
    const s = JSON.parse(fs.readFileSync(winStateFile(), 'utf8')), r = { x: s.x, y: s.y, width: s.width, height: s.height };
    const ok = screen.getAllDisplays().some((d) => r.x + 80 > d.bounds.x && r.x + 80 < d.bounds.x + d.bounds.width && r.y + 20 > d.bounds.y && r.y + 20 < d.bounds.y + d.bounds.height);
    return { ...(ok ? r : { width: r.width, height: r.height }), maximized: !!s.maximized };
  } catch { return {}; }
}
let winSaveTimer = null;
function saveWinState() {
  if (!win || win.isDestroyed()) return; clearTimeout(winSaveTimer);
  winSaveTimer = setTimeout(() => { try { const b = win.isMaximized() || win.isMinimized() ? (win.getNormalBounds ? win.getNormalBounds() : win.getBounds()) : win.getBounds(); fs.writeFileSync(winStateFile(), JSON.stringify({ ...b, maximized: win.isMaximized() })); } catch { /* ignore */ } }, 400);
}

// Buttons of the custom title bar
ipcMain.on('win:minimize', (e) => BrowserWindow.fromWebContents(e.sender)?.minimize());
ipcMain.on('win:toggleMaximize', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) (w.isMaximized() ? w.unmaximize() : w.maximize()); });
ipcMain.on('win:close', (e) => BrowserWindow.fromWebContents(e.sender)?.close());
ipcMain.handle('win:isMaximized', (e) => !!BrowserWindow.fromWebContents(e.sender)?.isMaximized());
ipcMain.on('app:locale', (e) => { e.returnValue = app.getLocale(); });
// Language chosen in the installer (NSIS writes the Windows LCID to the registry); only read once on first start
ipcMain.on('app:installerLocale', (e) => {
  e.returnValue = '';
  if (process.platform !== 'win32') return;
  try {
    const out = require('child_process').execFileSync('reg', ['query', 'HKCU\\Software\\PXKeys', '/v', 'InstallerLanguage'], { encoding: 'utf8', windowsHide: true, timeout: 3000 });
    const m = /InstallerLanguage\s+REG_SZ\s+(\d+)/.exec(out); if (m) e.returnValue = LCID[+m[1]] || '';
  } catch { /* not installed via the installer */ }
});
const LCID = { 1033: 'en', 1031: 'de', 1036: 'fr', 3082: 'es', 1040: 'it', 1046: 'pt-BR', 1043: 'nl', 1045: 'pl', 1049: 'ru', 1041: 'ja', 1042: 'ko', 2052: 'zh-CN' };
ipcMain.handle('app:info', () => ({ version: app.getVersion(), packaged: app.isPackaged }));

// ---------- Log & diagnostics ----------
const logFile = () => path.join(app.getPath('userData'), 'logs', 'pxkeys.log');
function log(level, msg) {
  try {
    const f = logFile(); fs.mkdirSync(path.dirname(f), { recursive: true });
    try { if (fs.statSync(f).size > 400 * 1024) fs.renameSync(f, f + '.old'); } catch { /* no file yet */ }
    fs.appendFileSync(f, `${new Date().toISOString()} [${level}] ${String(msg).slice(0, 2000)}\n`);
  } catch { /* logging must never interfere */ }
}
process.on('uncaughtException', (e) => log('main-error', e && e.stack || e));
process.on('unhandledRejection', (e) => log('main-rejection', e && e.stack || e));
ipcMain.on('log:write', (_e, level, msg) => log(['info', 'warn', 'error'].includes(level) ? 'ui-' + level : 'ui', msg));
const readTail = (f, n) => { try { return fs.readFileSync(f, 'utf8').split('\n').slice(-n).join('\n'); } catch { return ''; } };
ipcMain.handle('diag:export', async (_e, snap) => {
  const lines = [
    '=== PXKeys diagnostics ===', `Created: ${new Date().toISOString()}`,
    `PXKeys: ${app.getVersion()} (${app.isPackaged ? 'installed' : 'development'})`,
    `Electron: ${process.versions.electron} · Chromium: ${process.versions.chrome} · Node: ${process.versions.node}`,
    `System: ${os.type()} ${os.release()} ${os.arch()} · RAM ${Math.round(os.totalmem() / 1048576)} MB`,
    `Settings: ${JSON.stringify(settings)}`, '', '--- UI state (without profile contents) ---', JSON.stringify(snap || {}, null, 1), '',
    '--- Log (last 200 lines) ---', readTail(logFile(), 200) || '(empty)', '',
  ];
  const r = await dialog.showSaveDialog(win && !win.isDestroyed() ? win : undefined, { title: 'Save diagnostics', defaultPath: `pxkeys-diagnostics-${new Date().toISOString().slice(0, 10)}.txt`, filters: [{ name: 'Text file', extensions: ['txt'] }] });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, lines.join('\n'), 'utf8'); return { ok: true, path: r.filePath };
});
ipcMain.handle('diag:openLogs', () => require('electron').shell.openPath(path.dirname(logFile())));

function createWindow() {
  const ws = loadWinState();
  win = new BrowserWindow({
    width: ws.width || 1320, height: ws.height || 860, x: ws.x, y: ws.y, minWidth: 1120, minHeight: 720, show: false,
    frame: false, hasShadow: true, // custom title bar instead of the Windows frame
    backgroundColor: '#07090d', title: 'PXKeys', autoHideMenuBar: true, icon: iconFile('icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false },
  });
  win.webContents.on('console-message', (_e, level, message) => { if (level >= 2) log(level >= 3 ? 'ui-error' : 'ui-warn', message); });
  win.webContents.on('render-process-gone', (_e, d) => log('render-gone', JSON.stringify(d)));
  win.loadFile(path.join(__dirname, 'src', 'index.html'), { query: { demo: process.argv.includes('--demo') ? '1' : '' } });
  if (ws.maximized) win.maximize();
  win.once('ready-to-show', () => { if (!(process.argv.includes('--hidden') && settings.startHidden)) win.show(); });
  win.on('maximize', () => { win.webContents.send('win:state', { maximized: true }); saveWinState(); });
  win.on('unmaximize', () => { win.webContents.send('win:state', { maximized: false }); saveWinState(); });
  win.on('resize', saveWinState); win.on('move', saveWinState);
  win.on('close', (e) => { if (!quitting && settings.closeToTray) { e.preventDefault(); win.hide(); } });
}

if (!app.requestSingleInstanceLock()) { app.quit(); } else {
  app.on('second-instance', showWindow);
  app.whenReady().then(() => {
    loadSettings(); applyAutostart(); log('info', `Start ${app.getVersion()}`);
    Menu.setApplicationMenu(null);
    const ses = session.defaultSession;
    ses.setPermissionCheckHandler((_wc, permission) => permission === 'hid');
    ses.setDevicePermissionHandler((d) => d.deviceType === 'hid' && d.device.vendorId === VID);
    ses.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === 'hid'));
    ses.on('select-hid-device', (event, details, callback) => {
      event.preventDefault();
      const hit = details.deviceList.find((d) => d.vendorId === VID && (d.collections || []).some((c) => c.usagePage === VIA_USAGE_PAGE));
      callback(hit ? hit.deviceId : '');
    });
    createWindow(); buildTray(); startForegroundWatcher();
    require('./updater').init(() => win, log);
    app.on('activate', showWindow);
  });
  app.on('before-quit', () => { quitting = true; stopAudio(); stopMetrics(); stopPower(); if (fgProc) { try { fgProc.kill(); } catch { /* ignore */ } } });
  app.on('window-all-closed', () => { if (quitting) app.quit(); });
}
