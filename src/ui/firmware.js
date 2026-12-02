import { connect, isViaDevice, setBanner } from './connection.js';
import { $, $$, N, ask, fmtFw, same, sleep, state, toast, view } from './core.js';
import { commitKeymap, refreshKeys, refreshTestKeys } from './keyboard.js';
import { switchView } from './nav.js';
import { saveMacros } from '../macros.js';
import { mac, renderMacros, saveMacrosToDevice } from './macros-ui.js';
import { applyRgb } from './rgb.js';

// ---------- Firmware ----------
export async function initFw() {
  if (!N) return; state.fwInfo = await N.fwInfo(); if (!state.fwInfo?.ok) return;
  $('#nav [data-view=fw]').hidden = false; $('#fwBtn').onclick = flashFirmware; refreshFw();
}
export function refreshFw() {
  const info = state.fwInfo; if (!info?.ok) return; const live = state.mode === 'live', dev = state.fwDevice;
  $('#fwApp').textContent = fmtFw(info.version); $('#fwDev').textContent = live ? fmtFw(dev) : 'nicht verbunden';
  const old = live && (dev == null || dev < info.version);
  $('#fwState').textContent = !live ? 'Tastatur nicht verbunden – Installation trotzdem möglich (Flash-Modus nötig)' : old ? '⬆ Update verfügbar' : '✔ Aktuell';
  $('#fwBtn').textContent = old ? 'Auf v' + info.version + ' aktualisieren' : 'Firmware neu installieren';
  if (old && !state.flashing) setBanner(`<span>Neue Firmware <b>v${info.version}</b> verfügbar (Tastatur: ${fmtFw(dev)}).</span><button class="btn primary" id="bannerBtn">Jetzt aktualisieren</button>`, () => switchView('fw'));
}
const setStep = (name, status) => {
  const order = ['prepare', 'waiting', 'writing', 'reset', 'connect'], idx = order.indexOf(name);
  $$('#fwSteps li').forEach((li) => { const i = order.indexOf(li.dataset.s); li.className = i < idx ? 'done' : i === idx ? status : ''; });
};
const findViaDevice = async () => (navigator.hid ? (await navigator.hid.getDevices()).find(isViaDevice) : null);
const flashFirmware = async () => {
  if (state.flashing) return; const info = state.fwInfo, live = state.mode === 'live';
  if (!(await ask('Firmware installieren?', `Version ${info.version} wird auf die Tastatur geschrieben (ca. 30 Sekunden). Die Tastatur ist währenddessen nicht nutzbar – Maus bereithalten. Belegung und Beleuchtung werden vorher gesichert.`, 'Installieren'))) return;
  state.flashing = true; $('#fwBtn').disabled = true; setBanner('');
  const log = $('#fwLog'); log.hidden = true; log.textContent = ''; $('#fwHint').hidden = true; let off = () => {}, hintTimer;
  try {
    setStep('prepare', 'active');
    if (live) localStorage.setItem('gmmk2.autobackup', JSON.stringify({ keymap: state.keymap, rgb: state.rgb, macros: mac.list, at: Date.now() }));
    if (live) { try { await state.via.bootloader(); } catch { /* ältere Firmware: manuell in den Flash-Modus */ } }
    state.via = null; state.mode = 'none';
    off = N.onProgress(({ stage, text }) => { if (stage === 'log') { log.hidden = false; log.textContent += text; log.scrollTop = log.scrollHeight; } else setStep(stage, 'active'); });
    hintTimer = setTimeout(() => { $('#fwHint').hidden = false; }, 6000); setStep('waiting', 'active');
    const r = await N.flash(); clearTimeout(hintTimer); off(); $('#fwHint').hidden = true;
    if (!r.ok) { $('#fwSteps li.active')?.classList.replace('active', 'fail'); log.hidden = false; log.textContent += '\n' + r.error; throw new Error(r.error.split('\n')[0]); }
    setStep('connect', 'active'); let dev = null; for (let i = 0; i < 30 && !dev; i++) { await sleep(1000); dev = await findViaDevice(); }
    if (!dev) throw new Error('Flash erfolgreich, aber die Tastatur wurde nicht wiedergefunden. USB neu einstecken.');
    state.flashing = false; await connect(false); $$('#fwSteps li').forEach((li) => (li.className = 'done')); await offerRestore(); toast('Firmware aktualisiert auf ' + fmtFw(state.fwDevice));
  } catch (e) { clearTimeout(hintTimer); off(); toast(e.message || String(e), true); $('#fwSteps li.active')?.classList.replace('active', 'fail'); }
  finally { state.flashing = false; $('#fwBtn').disabled = false; if (state.mode === 'none') await connect(false); refreshFw(); }
};
async function offerRestore() {
  let b; try { b = JSON.parse(localStorage.getItem('gmmk2.autobackup') || 'null'); } catch { b = null; }
  if (!b || state.mode !== 'live') return;
  const needKm = !same(b.keymap, state.keymap), needMac = Array.isArray(b.macros) && !same(b.macros, mac.list);
  if (!needKm && !needMac) return;
  if (!(await ask('Eigene Einstellungen wiederherstellen?', 'Nach dem Update unterscheiden sich Belegung oder Makros von deiner Sicherung von vorhin. Soll sie zurückgespielt werden?', 'Wiederherstellen'))) return;
  if (needKm) { const km = state.keymap.map((layer, l) => b.keymap[l] || layer); await state.via.writeKeymap(km); state.keymap = km; }
  if (b.rgb) await applyRgb(b.rgb);
  if (needMac) { mac.list = b.macros; saveMacros(mac.list); await saveMacrosToDevice(); renderMacros(); }
  commitKeymap(); refreshKeys(); refreshTestKeys();
}
