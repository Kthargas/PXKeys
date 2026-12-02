import { DEFAULT_BASE, VIA_USAGE, VIA_USAGE_PAGE, VID } from '../config.js';
import { SimulatedKeyboard } from '../simulator.js';
import { Via, WebHidTransport } from '../via.js';
import { $, esc, guard, state, toast } from './core.js';
import { refreshFw } from './firmware.js';
import { refreshDevice } from './home.js';
import { refreshKeys, refreshLayerBar, refreshTestKeys, renderAdvanced } from './keyboard.js';
import { layerPoll } from './layerlive.js';
import { loadMacrosFromDevice } from './macros-ui.js';
import { syncAfterConnect } from './profiles-ui.js';
import { baseOk, buildEffects, perKeyOk } from './rgb.js';
import { onActionKey } from './actions.js';
import { defaultPerKey } from '../perkey.js';

// ---------- Verbindung ----------
export const isViaDevice = (d) => d.vendorId === VID && d.collections.some((c) => c.usagePage === VIA_USAGE_PAGE);
export function setBanner(html, onClick = () => connect(true)) { const b = $('#banner'); b.hidden = !html; b.innerHTML = html || ''; if (html) $('#bannerBtn')?.addEventListener('click', onClick); }
async function loadAll() {
  const v = state.via; state.protocol = await v.protocolVersion();
  if (state.protocol < 9) throw new Error(`VIA-Protokoll ${state.protocol} wird nicht unterstützt (mind. 9).`);
  state.layers = Math.min(await v.layerCount(), 8); state.keymap = await v.readKeymap(state.layers); state.rgb = await v.rgbGet();
  state.fwDevice = await v.firmwareVersion().catch(() => null);
  if (baseOk()) { state.rgb.base = await v.baseGet().catch(() => ({ ...DEFAULT_BASE })); state.lastBaseSent = JSON.stringify(state.rgb.base); }
  if (perKeyOk()) {
    const r = await v.perKeyGet().catch(() => null); state.rgb.perKey = r && r.on ? r.pk : defaultPerKey(); state.lastPkSent = JSON.stringify(state.rgb.perKey);
    v.onAction(onActionKey);
  }
  buildEffects(); await loadMacrosFromDevice(); state.layer = Math.min(state.layer, state.layers - 1);
  refreshLayerBar(); renderAdvanced(); refreshKeys(); refreshTestKeys(); refreshDevice(); refreshFw(); syncAfterConnect(); layerPoll();
}
export async function startDemo(reason) {
  state.sim = new SimulatedKeyboard(); state.via = new Via(state.sim); state.mode = 'demo'; await loadAll();
  setBanner(`<span>Demo-Modus – ${esc(reason)} Änderungen wirken nur in dieser Simulation.</span><button class="btn" id="bannerBtn">Tastatur verbinden</button>`);
}
export const connect = guard(async (gesture) => {
  if (!navigator.hid) return startDemo('WebHID ist hier nicht verfügbar.');
  let dev = (await navigator.hid.getDevices()).find(isViaDevice);
  if (!dev && gesture) dev = (await navigator.hid.requestDevice({ filters: [{ vendorId: VID, usagePage: VIA_USAGE_PAGE, usage: VIA_USAGE }] }))[0];
  if (!dev) { if (state.mode === 'none') await startDemo('keine VIA-Tastatur gefunden.'); else if (gesture) toast('Keine VIA-Tastatur gefunden. Firmware aktualisieren (Bereich „Firmware“).', true); return; }
  try { state.via = new Via(await WebHidTransport.open(dev)); state.mode = 'live'; state.sim = null; setBanner(''); await loadAll(); toast('Verbunden: ' + (dev.productName || 'GMMK2')); }
  catch (e) { state.mode = 'none'; await startDemo('Verbindung fehlgeschlagen (' + e.message + ').'); }
});
const updateUptime = guard(async () => { /* Laufzeit wird nicht mehr angezeigt – Verbindung wird so wachgehalten */ if (state.mode === 'live' && state.view !== 'test' && !state.flashing) await state.via.uptimeMs(); });
setInterval(updateUptime, 15000);
