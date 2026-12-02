import { connect, isViaDevice, setBanner } from './connection.js';
import { $, $$, N, ask, fmtFw, fwShow, same, sleep, state, toast, view } from './core.js';
import { commitKeymap, refreshKeys, refreshTestKeys } from './keyboard.js';
import { switchView } from './nav.js';
import { saveMacros } from '../macros.js';
import { mac, renderMacros, saveMacrosToDevice } from './macros-ui.js';
import { applyRgb } from './rgb.js';
import { t } from '../i18n.js';

// ---------- Firmware ----------
export async function initFw() {
  if (!N) return; state.fwInfo = await N.fwInfo(); if (!state.fwInfo?.ok) return;
  $('#nav [data-view=fw]').hidden = false; $('#fwBtn').onclick = flashFirmware; refreshFw();
}
export function refreshFw() {
  const info = state.fwInfo; if (!info?.ok) return; const live = state.mode === 'live', dev = state.fwDevice;
  $('#fwApp').textContent = fmtFw(info.version); $('#fwDev').textContent = live ? fmtFw(dev) : t('not connected');
  const old = live && (dev == null || dev < info.version);
  $('#fwState').textContent = !live ? t('Keyboard not connected – installing is still possible (flash mode required)') : old ? t('⬆ Update available') : t('✔ Up to date');
  $('#fwBtn').textContent = old ? t('Update to v{v}', { v: fwShow(info.version) }) : t('Reinstall firmware');
  if (old && !state.flashing) setBanner(`<span>${t('New firmware <b>v{v}</b> available (keyboard: {dev}).', { v: fwShow(info.version), dev: fmtFw(dev) })}</span><button class="btn primary" id="bannerBtn">${t('Update now')}</button>`, () => switchView('fw'));
}
const setStep = (name, status) => {
  const order = ['prepare', 'waiting', 'writing', 'reset', 'connect'], idx = order.indexOf(name);
  $$('#fwSteps li').forEach((li) => { const i = order.indexOf(li.dataset.s); li.className = i < idx ? 'done' : i === idx ? status : ''; });
};
const findViaDevice = async () => (navigator.hid ? (await navigator.hid.getDevices()).find(isViaDevice) : null);
const flashFirmware = async () => {
  if (state.flashing) return; const info = state.fwInfo, live = state.mode === 'live';
  if (!(await ask(t('Install firmware?'), t('Version {v} will be written to the keyboard (about 30 seconds). The keyboard cannot be used meanwhile – keep a mouse handy. Layout and lighting are backed up first.', { v: fwShow(info.version) }), t('Install')))) return;
  state.flashing = true; $('#fwBtn').disabled = true; setBanner('');
  const log = $('#fwLog'); log.hidden = true; log.textContent = ''; $('#fwHint').hidden = true; let off = () => {}, hintTimer;
  try {
    setStep('prepare', 'active');
    if (live) localStorage.setItem('gmmk2.autobackup', JSON.stringify({ keymap: state.keymap, rgb: state.rgb, macros: mac.list, at: Date.now() }));
    if (live) { try { await state.via.bootloader(); } catch { /* older firmware: switch to flash mode manually */ } }
    state.via = null; state.mode = 'none';
    off = N.onProgress(({ stage, text }) => { if (stage === 'log') { log.hidden = false; log.textContent += text; log.scrollTop = log.scrollHeight; } else setStep(stage, 'active'); });
    hintTimer = setTimeout(() => { $('#fwHint').hidden = false; }, 6000); setStep('waiting', 'active');
    const r = await N.flash(); clearTimeout(hintTimer); off(); $('#fwHint').hidden = true;
    if (!r.ok) { $('#fwSteps li.active')?.classList.replace('active', 'fail'); log.hidden = false; log.textContent += '\n' + r.error; throw new Error(r.error.split('\n')[0]); }
    setStep('connect', 'active'); let dev = null; for (let i = 0; i < 30 && !dev; i++) { await sleep(1000); dev = await findViaDevice(); }
    if (!dev) throw new Error(t('Flash succeeded, but the keyboard was not found again. Replug the USB cable.'));
    state.flashing = false; await connect(false); $$('#fwSteps li').forEach((li) => (li.className = 'done')); await offerRestore(); toast(t('Firmware updated to {v}', { v: fmtFw(state.fwDevice) }));
  } catch (e) { clearTimeout(hintTimer); off(); toast(e.message || String(e), true); $('#fwSteps li.active')?.classList.replace('active', 'fail'); }
  finally { state.flashing = false; $('#fwBtn').disabled = false; if (state.mode === 'none') await connect(false); refreshFw(); }
};
async function offerRestore() {
  let b; try { b = JSON.parse(localStorage.getItem('gmmk2.autobackup') || 'null'); } catch { b = null; }
  if (!b || state.mode !== 'live') return;
  const needKm = !same(b.keymap, state.keymap), needMac = Array.isArray(b.macros) && !same(b.macros, mac.list);
  if (!needKm && !needMac) return;
  if (!(await ask(t('Restore your settings?'), t('After the update, your layout or macros differ from the backup made a moment ago. Restore it?'), t('Restore')))) return;
  if (needKm) { const km = state.keymap.map((layer, l) => b.keymap[l] || layer); await state.via.writeKeymap(km); state.keymap = km; }
  if (b.rgb) await applyRgb(b.rgb);
  if (needMac) { mac.list = b.macros; saveMacros(mac.list); await saveMacrosToDevice(); renderMacros(); }
  commitKeymap(); refreshKeys(); refreshTestKeys();
}
