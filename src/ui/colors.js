import { LAYOUT_KEYS } from '../layout-data.js';
import { describe } from '../keycodes.js';
import { EFFECT_PK_STATIC, defaultPerKey, hexToRgb, isPerKeyEffect, matrixIndex, normalizePerKey } from '../perkey.js';
import { $, $$, activeProfile, clone, esc, guard, keyPos, saveProf, state, view } from './core.js';
import { buildKeyboard, fitAll } from './keyboard.js';
import { perKeyOk, setEffect } from './rgb.js';
import { t as tr } from '../i18n.js';

// ---------- Custom colors per key ----------
let brush = 1, painting = false, liveTimer = null, saveTimer = null;
const pk = () => (state.rgb.perKey = normalizePerKey(state.rgb.perKey));

/** Send changes to the keyboard in batches; only the default profile is saved permanently. */
function send() {
  clearTimeout(liveTimer); clearTimeout(saveTimer);
  liveTimer = setTimeout(guard(async () => {
    const p = pk(); state.lastPkSent = JSON.stringify(p);
    const a = activeProfile(); if (a) { a.rgb = clone(state.rgb); saveProf(); }
    if (state.via && perKeyOk()) await state.via.perKeySet(p);
  }), 120);
  saveTimer = setTimeout(guard(async () => { const a = activeProfile(); if (state.via && perKeyOk() && a?.isDefault) await state.via.perKeySet(pk(), { save: true }); }), 2500);
}
function ensureEffect() { if (!isPerKeyEffect(state.rgb.effect)) setEffect(EFFECT_PK_STATIC); }

function paintKey(i) {
  if (!perKeyOk()) return;
  const p = pk(), m = matrixIndex(i); if (p.map[m] === brush) return;
  p.map[m] = brush; ensureEffect(); refreshColors(); send();
}
function paintMany(idx) { const p = pk(); for (const i of idx) p.map[matrixIndex(i)] = brush; ensureEffect(); refreshColors(); send(); }
const byCap = (caps) => LAYOUT_KEYS.map((_, i) => i).filter((i) => caps.includes(describe(state.keymap?.[0]?.[LAYOUT_KEYS[i][0]]?.[LAYOUT_KEYS[i][1]] ?? 0).cap.toUpperCase()));

export function refreshColors() {
  if (!state.rgb || !view.colorEls?.length) return;
  const ok = perKeyOk(), p = pk(), on = isPerKeyEffect(state.rgb.effect);
  $('#colorsLock').hidden = ok;
  $$('#colorsMode button').forEach((b) => b.classList.toggle('on', +b.dataset.fx === (on ? state.rgb.effect : 0)));
  $('#colorsPal').innerHTML = p.pal.map((h, n) => `<button class="swatch ${n === brush ? 'on' : ''}" data-n="${n}" style="--c:${esc(h)}" title="${esc(tr('Color {n} – click to paint', { n: n + 1 }))}"><input type="color" value="${esc(h)}" data-n="${n}" aria-label="${esc(tr('Change color {n}', { n: n + 1 }))}"></button>`).join('');
  $$('#colorsPal .swatch').forEach((b) => (b.onclick = (e) => { if (e.target.tagName === 'INPUT') return; brush = +b.dataset.n; refreshColors(); }));
  $$('#colorsPal input').forEach((inp) => {
    inp.oninput = () => { pk().pal[+inp.dataset.n] = inp.value; ensureEffect(); $$('#colorsPal .swatch')[+inp.dataset.n].style.setProperty('--c', inp.value); paintAll(); send(); };
    inp.onclick = (e) => e.stopPropagation(); inp.onchange = () => refreshColors();
  });
  paintAll();
}
function paintAll() {
  const p = pk();
  view.colorEls.forEach((el, i) => {
    const h = p.pal[p.map[matrixIndex(i)] & 7], [r, g, b] = hexToRgb(h);
    el.style.setProperty('--lc', h); el.style.setProperty('--gl', '10');
    el.classList.toggle('lightkey', r * 0.3 + g * 0.59 + b * 0.11 > 150);
  });
}
function refreshCaps() {
  if (!state.keymap) return;
  LAYOUT_KEYS.forEach(([r, c], i) => { const d = describe(state.keymap[0][r][c]); view.colorEls[i].textContent = d.cap; view.colorEls[i].style.fontSize = d.cap.length > 3 ? '9px' : ''; });
}
export function showColors() { refreshCaps(); refreshColors(); requestAnimationFrame(fitAll); }

export function bindColors() {
  const el = $('#kbColors'); if (!el) return;
  view.colorEls = buildKeyboard(el, () => {}); el.classList.add('paint');
  view.colorEls.forEach((k, i) => {
    k.addEventListener('mousedown', (e) => { if (e.button !== 0) return; e.preventDefault(); painting = true; paintKey(i); });
    k.addEventListener('mouseenter', () => { if (painting) paintKey(i); });
  });
  window.addEventListener('mouseup', () => { painting = false; });
  $('#colorsMode').onclick = (e) => { const b = e.target.closest('button'); if (!b || !perKeyOk()) return; const fx = +b.dataset.fx; if (fx) { setEffect(fx); send(); } else if (isPerKeyEffect(state.rgb.effect)) setEffect(14); refreshColors(); };
  $('#colorsTools').onclick = (e) => {
    const b = e.target.closest('button'); if (!b || !perKeyOk()) return; const t = b.dataset.t, p = pk();
    if (t === 'all') paintMany(LAYOUT_KEYS.map((_, i) => i));
    else if (t === 'wasd') paintMany(byCap(['W', 'A', 'S', 'D']));
    else if (t === 'arrows') paintMany(byCap(['↑', '↓', '←', '→', 'UP', 'DOWN', 'LEFT', 'RIGHT']));
    else if (t === 'frow') paintMany(LAYOUT_KEYS.map((_, i) => i).filter((i) => keyPos[i][1] < 0.13));
    else if (t === 'numrow') paintMany(LAYOUT_KEYS.map((_, i) => i).filter((i) => keyPos[i][1] >= 0.13 && keyPos[i][1] < 0.27 && keyPos[i][0] < 0.74));
    else if (t === 'gradient') { LAYOUT_KEYS.forEach((_, i) => { p.map[matrixIndex(i)] = Math.min(7, Math.floor(keyPos[i][0] * 8)); }); ensureEffect(); refreshColors(); send(); }
    else if (t === 'reset') { state.rgb.perKey = defaultPerKey(); refreshColors(); send(); }
  };
}
