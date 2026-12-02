// Automatische Updates über GitHub Releases (electron-updater).
// Ohne eingerichtete Release-Quelle (build.publish in package.json) bleibt alles ruhig: Status "unconfigured".
const { app, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

let autoUpdater = null, state = { status: 'idle', version: null, percent: 0, error: '' };
const configured = () => app.isPackaged && fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'));
const portable = () => !!process.env.PORTABLE_EXECUTABLE_DIR;

function init(getWin, log) {
  const send = () => { const w = getWin(); if (w && !w.isDestroyed()) w.webContents.send('update:event', state); };
  const set = (patch) => { state = { ...state, ...patch }; send(); };
  const reason = () => (!app.isPackaged ? 'dev' : portable() ? 'portable' : !configured() ? 'unconfigured' : '');

  const load = () => {
    if (autoUpdater) return autoUpdater;
    autoUpdater = require('electron-updater').autoUpdater;
    autoUpdater.autoDownload = false; autoUpdater.autoInstallOnAppQuit = false; autoUpdater.logger = null;
    autoUpdater.on('checking-for-update', () => set({ status: 'checking', error: '' }));
    autoUpdater.on('update-available', (i) => set({ status: 'available', version: i.version }));
    autoUpdater.on('update-not-available', () => set({ status: 'current' }));
    autoUpdater.on('download-progress', (p) => set({ status: 'downloading', percent: Math.round(p.percent) }));
    autoUpdater.on('update-downloaded', (i) => set({ status: 'ready', version: i.version, percent: 100 }));
    autoUpdater.on('error', (e) => { log('update-error', e && e.message); set({ status: 'error', error: String((e && e.message) || e).split('\n')[0].slice(0, 200) }); });
    return autoUpdater;
  };

  ipcMain.handle('update:state', () => ({ ...state, unavailable: reason(), version: state.version, current: app.getVersion() }));
  ipcMain.handle('update:check', async () => { if (reason()) return { ...state, unavailable: reason() }; try { await load().checkForUpdates(); } catch (e) { set({ status: 'error', error: String(e.message || e).split('\n')[0].slice(0, 200) }); } return state; });
  ipcMain.handle('update:download', async () => { if (reason() || state.status !== 'available') return state; try { await load().downloadUpdate(); } catch (e) { set({ status: 'error', error: String(e.message || e).split('\n')[0].slice(0, 200) }); } return state; });
  ipcMain.handle('update:install', () => { if (state.status === 'ready') { setImmediate(() => load().quitAndInstall(false, true)); } });
  // Beim Start leise im Hintergrund nachsehen (nur wenn eingerichtet)
  setTimeout(() => { if (!reason()) load().checkForUpdates().catch(() => {}); }, 15000);
}
module.exports = { init };
