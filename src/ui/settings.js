import { LANGUAGES, getPreference, setPreference, t } from '../i18n.js';
import { LICENSES } from '../licenses-data.js';
import { $, $$, N, esc, fmtFw, fwShow, guard, state, toast } from './core.js';
import { showIntro } from './intro.js';
import { openPalette } from './palette.js';
import { setAuto } from './profiles-ui.js';

// ---------- Settings ----------
const aboutHtml = () => `<div class="setrow"><div><b>PXKeys ${state.appVersion ? 'v' + state.appVersion : t('(development build)')}</b><small>${t('Control center for the Glorious GMMK2 96% ISO')} · ${t('Firmware in this app: v{v}', { v: state.fwInfo ? fwShow(state.fwInfo.version) : '–' })}${state.mode === 'live' ? ' · ' + t('on the keyboard: {v}', { v: fmtFw(state.fwDevice) }) : ''}</small></div></div>`;
/** Custom title bar: window buttons, version, quick search. */
export function initTitlebar() {
  $('#tbTitle').textContent = t('Home'); $('#tbSearch').onclick = openPalette;
  const W = N && N.win; if (!W) { $('#winCtl').hidden = true; $('#tbVersion').textContent = 'Demo'; return; }
  $('#wMin').onclick = () => W.minimize(); $('#wMax').onclick = () => W.toggleMaximize(); $('#wClose').onclick = () => W.close();
  const mark = (m) => { $('#wMax').classList.toggle('max', !!m); $('#wMax').title = m ? t('Restore') : t('Maximize'); };
  W.onState((s) => mark(s.maximized)); W.isMaximized().then(mark);
  N.appInfo().then((i) => { state.appVersion = i.version; $('#tbVersion').textContent = 'v' + i.version; });
}
const diagSnapshot = () => ({ mode: state.mode, fwApp: state.fwInfo?.version ?? null, fwDevice: state.fwDevice ?? null, layers: state.layers, profiles: state.profiles.length, auto: !!state.auto, effect: state.rgb?.effect ?? null, view: state.view, ua: navigator.userAgent });
function showLicenses() {
  let d = $('#licDlg'); if (!d) { d = document.createElement('dialog'); d.id = 'licDlg'; document.body.append(d); }
  d.innerHTML = `<div class="lic"><h3>${t('Licenses &amp; notices')}</h3><p>${t('PXKeys uses the following components. Thanks to everyone who makes them possible.')}</p><div class="lic-list">${LICENSES.map((l) => `<details><summary><b>${esc(l.name)}</b><span>${esc(l.lic)}</span></summary><pre>${esc(l.text)}</pre><small>${esc(l.url)}</small></details>`).join('')}</div><div class="dlg-actions"><button class="btn primary" id="licClose">${t('Close')}</button></div></div>`;
  d.showModal(); $('#licClose').onclick = () => d.close();
}
// ---------- Updates ----------
const UPD_TEXT = {
  dev: t('Updates are only available in the installed version.'), portable: t('The portable version does not update itself – download the new version.'),
  unconfigured: t('Automatic updates are not set up yet (release source missing).'),
  idle: t('Not checked yet.'), checking: t('Checking for updates …'), current: t('PXKeys is up to date.'), error: t('The update check failed.'),
};
let updOff = null;
async function renderUpdate() {
  const box = $('#updBox'); if (!box || !N?.update) return; if (updOff) updOff();
  const draw = (st) => {
    const un = st.unavailable, s = st.status;
    const text = un ? UPD_TEXT[un] : s === 'available' ? t('Version {v} is available.', { v: st.version }) : s === 'downloading' ? t('Downloading … {p} %', { p: st.percent }) : s === 'ready' ? t('Version {v} is ready – PXKeys restarts to install it.', { v: st.version }) : s === 'error' ? `${UPD_TEXT.error} ${st.error || ''}` : UPD_TEXT[s] || '';
    const btn = un ? '' : s === 'available' ? `<button class="btn primary" id="updDl">${t('Download')}</button>` : s === 'ready' ? `<button class="btn primary" id="updInst">${t('Restart &amp; install')}</button>` : s === 'downloading' || s === 'checking' ? '' : `<button class="btn" id="updCheck">${t('Check now')}</button>`;
    box.innerHTML = `<div><b>${t('Updates')}</b><small>${esc(text)}</small></div>${btn}`;
    $('#updCheck')?.addEventListener('click', () => N.update.check()); $('#updDl')?.addEventListener('click', () => N.update.download()); $('#updInst')?.addEventListener('click', () => N.update.install());
  };
  draw(await N.update.state()); updOff = N.update.onEvent((st) => draw({ ...st, unavailable: '' }));
}
const introRow = () => `<div class="setrow"><div><b>${t('Introduction')}</b><small>${t('Watch the short first-run tour again.')}</small></div><button class="btn" id="introBtn">${t('Show')}</button></div>`;
const licRow = () => `<div class="setrow"><div><b>${t('Licenses')}</b><small>${t('Open-source components in PXKeys and their license texts.')}</small></div><button class="btn" id="licBtn">${t('Show')}</button></div>`;
const langRow = () => {
  const pref = getPreference();
  return `<div class="setrow"><div><b>${t('Language')}</b><small>${t('“Automatic” follows the system language. Changing it reloads the app.')}</small></div><select class="sel" id="langSel"><option value="auto"${pref === 'auto' ? ' selected' : ''}>${t('Automatic')}</option>${LANGUAGES.map(([c, n]) => `<option value="${c}"${pref === c ? ' selected' : ''}>${n}</option>`).join('')}</select></div>`;
};
const bindCommon = () => {
  $('#introBtn').onclick = () => showIntro(); $('#licBtn').onclick = showLicenses;
  $('#langSel').onchange = (e) => { setPreference(e.target.value); location.reload(); };
};
export async function renderSettings() {
  const box = $('#settingsBox');
  if (!N) { box.innerHTML = langRow() + `<div class="empty">${t('These settings are only available in the installed desktop app.')}</div>` + introRow() + licRow() + aboutHtml(); bindCommon(); return; }
  state.settings = await N.settingsGet();
  const rows = [['closeToTray', t('Keep running in the background'), t('The close button minimizes to the tray. Profiles keep switching when you start programs.')],
    ['autostart', t('Start with Windows'), t('PXKeys starts automatically when you sign in (installed version only).')],
    ['startHidden', t('Start minimized'), t('On autostart, only show up in the tray without a window.')]];
  box.innerHTML = langRow() + rows.map(([k, title, d]) => `<div class="setrow"><div><b>${title}</b><small>${d}</small></div><label class="switch"><input type="checkbox" data-k="${k}" ${state.settings[k] ? 'checked' : ''}><span></span></label></div>`).join('')
    + `<div class="setrow"><div><b>${t('Switch between profiles automatically')}</b><small>${t('Adapts the lighting (and optionally the layout) to the program in the foreground.')}</small></div><label class="switch"><input type="checkbox" id="autoToggle3" ${state.auto ? 'checked' : ''}><span></span></label></div>` + `<div class="setrow" id="updBox"></div>` + introRow()
    + `<div class="setrow"><div><b>${t('Diagnostics')}</b><small>${t('Saves a text file with versions, system and error log for troubleshooting. Profiles, macros and keystrokes are not included.')}</small></div><span class="row-btns"><button class="btn" id="diagBtn">${t('Export')}</button><button class="btn" id="logsBtn">${t('Open folder')}</button></span></div>` + licRow() + aboutHtml();
  renderUpdate(); bindCommon(); $('#logsBtn').onclick = () => N.diagOpenLogs();
  $('#diagBtn').onclick = guard(async () => { const r = await N.diagExport(diagSnapshot()); if (r.ok) toast(t('Diagnostics saved')); });
  $$('input[data-k]', box).forEach((i) => (i.onchange = guard(async () => { state.settings = await N.settingsSet({ [i.dataset.k]: i.checked }); toast(t('Saved')); })));
  $('#autoToggle3').onchange = (e) => setAuto(e.target.checked);
}
