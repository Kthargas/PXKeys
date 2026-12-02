import { LAYOUT_KEYS } from '../layout-data.js';
import { $$, sleep, state, view } from './core.js';
import { refreshCaps, refreshKeys, refreshLayerBar } from './keyboard.js';

// ---------- Layer live anzeigen: Fn (oder jede „Layer halten“-Taste) gedrückt -> Vorschau zeigt diesen Layer ----------
let layerPolling = false;
function applyLiveLayer(n) {
  if (n === state.liveLayer) return; state.liveLayer = n;
  refreshKeys(); refreshCaps(view.homeEls, n ?? 0); refreshLayerBar();
  $$('.kb-fit-wrap').forEach((w) => w.classList.toggle('peek', n != null && !!w.querySelector('#kbKeys, #kbHome')));
}
export async function layerPoll() {
  if (layerPolling) return; layerPolling = true;
  try {
    while (state.via && (state.mode === 'live' || state.mode === 'demo') && !state.flashing && !document.hidden && (state.view === 'keys' || state.view === 'home')) {
      const m = await state.via.matrixState(); let live = null;
      for (let i = 0; i < LAYOUT_KEYS.length && live === null; i++) {
        const [r, c] = LAYOUT_KEYS[i]; if (!((m[r] >> c) & 1)) continue;
        const code = state.keymap[0][r][c]; if (code >= 0x5220 && code < 0x5230 && (code & 0x1f) < state.layers) live = code & 0x1f; // MO(n)
      }
      applyLiveLayer(live); await sleep(40);
    }
  } catch (e) { /* Verbindung kurz weg */ }
  layerPolling = false; applyLiveLayer(null);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) layerPoll(); });
