import { DEFAULT_KEYMAP } from '../default-keymap.js';
import { EVENT_CODES } from '../keycodes.js';
import { LAYOUT_KEYS } from '../layout-data.js';
import { $, sleep, state, toast, view } from './core.js';
import { assign } from './keyboard.js';
import { mac, macRecordKey } from './macros-ui.js';
import { openPalette } from './palette.js';

// ---------- Tastentest ----------
let polling = false, matrixSeen = false, osPresses = 0
export const osDown = new Set();
export async function pollMatrix() {
  if (polling) return; polling = true;
  try {
    while (state.view === 'test' && state.via) {
      const m = await state.via.matrixState();
      LAYOUT_KEYS.forEach(([r, c], i) => {
        const hw = (m[r] >> c) & 1, down = hw || osDown.has(i), el = view.testEls[i];
        if (hw && !matrixSeen) { matrixSeen = true; $('#testNote').hidden = true; $('#testOk').hidden = false; }
        if (down) state.seen.add(i); el.classList.toggle('down', !!down); el.classList.toggle('seen', !down && state.seen.has(i));
      });
      $('#testCount').textContent = state.seen.size; await sleep(8);
    }
  } catch (e) { toast('Tastentest abgebrochen: ' + e.message, true); }
  polling = false;
}
function osKey(code, down, e) {
  e.preventDefault(); if (!state.keymap) return;
  LAYOUT_KEYS.forEach(([r, c], i) => { if (state.keymap[0][r][c] === code) { down ? osDown.add(i) : osDown.delete(i); if (down) state.seen.add(i); } });
  if (down) setTimeout(() => { osPresses++; $('#testNote').hidden = matrixSeen || osPresses < 4; }, 400);
}
function simPress(code, down, e) {
  e.preventDefault(); const i = DEFAULT_KEYMAP[0].indexOf(code); if (i < 0) return; const [r, c] = LAYOUT_KEYS[i]; state.sim.press(r, c, down);
}
window.addEventListener('keydown', (e) => {
  if (mac.rec && state.view === 'macros') return macRecordKey(e, true);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return openPalette(); }
  const code = EVENT_CODES[e.code];
  if (state.capture && state.view === 'keys' && code != null) { e.preventDefault(); state.capture = false; assign(code); return; }
  if (state.view === 'test' && code != null) { if (state.mode === 'demo') simPress(code, true, e); else osKey(code, true, e); }
});
window.addEventListener('keyup', (e) => { if (mac.rec && state.view === 'macros') return macRecordKey(e, false); const code = EVENT_CODES[e.code]; if (state.view === 'test' && code != null) { if (state.mode === 'demo') simPress(code, false, e); else osKey(code, false, e); } });
