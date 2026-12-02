import { LICENSES } from '../licenses-data.js';
import { $, $$, N, esc, fmtFw, guard, state, toast } from './core.js';
import { showIntro } from './intro.js';
import { openPalette } from './palette.js';
import { setAuto } from './profiles-ui.js';

// ---------- Einstellungen ----------
const aboutHtml = () => `<div class="setrow"><div><b>PXKeys ${state.appVersion ? 'v' + state.appVersion : '(Entwicklungsversion)'}</b><small>Steuerzentrale für die Glorious GMMK2 96 % ISO · Firmware in dieser App: v${state.fwInfo?.version ?? '–'}${state.mode === 'live' ? ' · auf der Tastatur: ' + fmtFw(state.fwDevice) : ''}</small></div></div>`;
/** Eigene Titelleiste: Fenster-Knöpfe, Version, Schnellsuche. */
export function initTitlebar() {
  $('#tbTitle').textContent = 'Start'; $('#tbSearch').onclick = openPalette;
  const W = N && N.win; if (!W) { $('#winCtl').hidden = true; $('#tbVersion').textContent = 'Demo'; return; }
  $('#wMin').onclick = () => W.minimize(); $('#wMax').onclick = () => W.toggleMaximize(); $('#wClose').onclick = () => W.close();
  const mark = (m) => { $('#wMax').classList.toggle('max', !!m); $('#wMax').title = m ? 'Verkleinern' : 'Maximieren'; };
  W.onState((s) => mark(s.maximized)); W.isMaximized().then(mark);
  N.appInfo().then((i) => { state.appVersion = i.version; $('#tbVersion').textContent = 'v' + i.version; });
}
const diagSnapshot = () => ({ mode: state.mode, fwApp: state.fwInfo?.version ?? null, fwDevice: state.fwDevice ?? null, layers: state.layers, profiles: state.profiles.length, auto: !!state.auto, effect: state.rgb?.effect ?? null, view: state.view, ua: navigator.userAgent });
function showLicenses() {
  let d = $('#licDlg'); if (!d) { d = document.createElement('dialog'); d.id = 'licDlg'; document.body.append(d); }
  d.innerHTML = `<div class="lic"><h3>Lizenzen &amp; Hinweise</h3><p>PXKeys nutzt die folgenden Komponenten. Danke an alle, die sie möglich machen.</p><div class="lic-list">${LICENSES.map((l) => `<details><summary><b>${esc(l.name)}</b><span>${esc(l.lic)}</span></summary><pre>${esc(l.text)}</pre><small>${esc(l.url)}</small></details>`).join('')}</div><div class="dlg-actions"><button class="btn primary" id="licClose">Schließen</button></div></div>`;
  d.showModal(); $('#licClose').onclick = () => d.close();
}
// ---------- Updates ----------
const UPD_TEXT = {
  dev: 'Updates gibt es nur in der installierten Version.', portable: 'Die portable Version aktualisiert sich nicht selbst – lade die neue Version herunter.',
  unconfigured: 'Automatische Updates sind noch nicht eingerichtet (Release-Quelle fehlt).',
  idle: 'Noch nicht geprüft.', checking: 'Suche nach Updates …', current: 'PXKeys ist aktuell.', error: 'Die Update-Suche ist fehlgeschlagen.',
};
let updOff = null;
async function renderUpdate() {
  const box = $('#updBox'); if (!box || !N?.update) return; if (updOff) updOff();
  const draw = (st) => {
    const un = st.unavailable, s = st.status;
    const text = un ? UPD_TEXT[un] : s === 'available' ? `Version ${st.version} ist verfügbar.` : s === 'downloading' ? `Wird geladen … ${st.percent} %` : s === 'ready' ? `Version ${st.version} ist bereit – PXKeys startet zum Installieren neu.` : s === 'error' ? `${UPD_TEXT.error} ${st.error || ''}` : UPD_TEXT[s] || '';
    const btn = un ? '' : s === 'available' ? '<button class="btn primary" id="updDl">Herunterladen</button>' : s === 'ready' ? '<button class="btn primary" id="updInst">Neu starten &amp; installieren</button>' : s === 'downloading' || s === 'checking' ? '' : '<button class="btn" id="updCheck">Jetzt suchen</button>';
    box.innerHTML = `<div><b>Updates</b><small>${esc(text)}</small></div>${btn}`;
    $('#updCheck')?.addEventListener('click', () => N.update.check()); $('#updDl')?.addEventListener('click', () => N.update.download()); $('#updInst')?.addEventListener('click', () => N.update.install());
  };
  draw(await N.update.state()); updOff = N.update.onEvent((st) => draw({ ...st, unavailable: '' }));
}
export async function renderSettings() {
  const box = $('#settingsBox');
  if (!N) { box.innerHTML = '<div class="empty">Diese Einstellungen gibt es nur in der installierten Desktop-App.</div>' + `<div class="setrow"><div><b>Einführung</b><small>Die kurze Tour noch einmal ansehen.</small></div><button class="btn" id="introBtn">Anzeigen</button></div><div class="setrow"><div><b>Lizenzen</b><small>Open-Source-Komponenten in PXKeys.</small></div><button class="btn" id="licBtn">Anzeigen</button></div>` + aboutHtml(); $('#introBtn').onclick = () => showIntro(); $('#licBtn').onclick = showLicenses; return; }
  state.settings = await N.settingsGet();
  const rows = [['closeToTray', 'Im Hintergrund weiterlaufen', 'Das Schließen-Kreuz minimiert in den Infobereich. Profile wechseln dann weiter, wenn du Programme startest.'],
    ['autostart', 'Mit Windows starten', 'PXKeys startet beim Anmelden automatisch (nur in der installierten Version).'],
    ['startHidden', 'Minimiert starten', 'Beim Autostart nur im Infobereich erscheinen, ohne Fenster.']];
  box.innerHTML = rows.map(([k, t, d]) => `<div class="setrow"><div><b>${t}</b><small>${d}</small></div><label class="switch"><input type="checkbox" data-k="${k}" ${state.settings[k] ? 'checked' : ''}><span></span></label></div>`).join('')
    + `<div class="setrow"><div><b>Automatisch zwischen Profilen wechseln</b><small>Passt Licht (und optional Belegung) dem Programm im Vordergrund an.</small></div><label class="switch"><input type="checkbox" id="autoToggle3" ${state.auto ? 'checked' : ''}><span></span></label></div>` + `<div class="setrow" id="updBox"></div><div class="setrow"><div><b>Einführung</b><small>Die kurze Tour vom ersten Start noch einmal ansehen.</small></div><button class="btn" id="introBtn">Anzeigen</button></div><div class="setrow"><div><b>Diagnose</b><small>Speichert eine Textdatei mit Versionen, System und Fehlerprotokoll für die Fehlersuche. Profile, Makros und Tastatureingaben sind nicht enthalten.</small></div><span class="row-btns"><button class="btn" id="diagBtn">Exportieren</button><button class="btn" id="logsBtn">Ordner öffnen</button></span></div><div class="setrow"><div><b>Lizenzen</b><small>Open-Source-Komponenten in PXKeys und ihre Lizenztexte.</small></div><button class="btn" id="licBtn">Anzeigen</button></div>` + aboutHtml();
  renderUpdate(); $('#introBtn').onclick = () => showIntro(); $('#licBtn').onclick = showLicenses; $('#logsBtn').onclick = () => N.diagOpenLogs();
  $('#diagBtn').onclick = guard(async () => { const r = await N.diagExport(diagSnapshot()); if (r.ok) toast('Diagnose gespeichert'); });
  $$('input[data-k]', box).forEach((i) => (i.onchange = guard(async () => { state.settings = await N.settingsSet({ [i.dataset.k]: i.checked }); toast('Gespeichert'); })));
  $('#autoToggle3').onchange = (e) => setAuto(e.target.checked);
}
