import { RGB_EFFECTS } from '../config.js';
import { icon } from '../icons.js';
import { $, $$, esc, state } from './core.js';
import { NAV, switchView } from './nav.js';
import { applyProfile, setAuto } from './profiles-ui.js';
import { saveRgbPermanently, setEffect } from './rgb.js';

// ---------- Schnellsuche (Strg+K) ----------
let palItems = [], palSel = 0;
const paletteCommands = () => [
  ...NAV.filter((n) => n.id && n.id !== '_palette' && !(n.id === 'fw' && !state.fwInfo?.ok)).map((n) => ({ label: `Gehe zu: ${n.label}`, ic: n.icon, hint: 'Ansicht', run: () => switchView(n.id) })),
  ...state.profiles.map((p) => ({ label: `Profil aktivieren: ${p.name}`, ic: p.icon, hint: 'Profil', run: () => applyProfile(p, 'Manuell') })),
  { label: state.auto ? 'Automatisches Wechseln ausschalten' : 'Automatisches Wechseln einschalten', ic: 'refresh-cw', hint: 'Profile', run: () => setAuto(!state.auto) },
  { label: 'Beleuchtung dauerhaft speichern', ic: 'download', hint: 'Licht', run: saveRgbPermanently },
  ...RGB_EFFECTS.map(([n], id) => ({ label: `Effekt: ${n}`, ic: 'sparkles', hint: 'Licht', run: () => setEffect(id) })),
];
function renderPalette(q) {
  const toks = q.toLowerCase().split(/\s+/).filter(Boolean);
  palItems = paletteCommands().filter((c) => toks.every((t) => c.label.toLowerCase().includes(t))).slice(0, 40); palSel = 0;
  $('#palList').innerHTML = palItems.length ? palItems.map((c, i) => `<div class="pal-item ${i === 0 ? 'on' : ''}" data-i="${i}">${icon(c.ic, 17)}<span>${esc(c.label)}</span><small>${c.hint}</small></div>`).join('') : '<div class="empty">Keine Treffer</div>';
}
export function openPalette() { const d = $('#palette'); if (d.open) return; $('#palInput').value = ''; renderPalette(''); d.showModal(); $('#palInput').focus(); }
function runPalette(i) { const c = palItems[i]; if (!c) return; $('#palette').close(); c.run(); }
export function bindPalette() {
  $('#palInput').addEventListener('input', (e) => renderPalette(e.target.value));
  $('#palInput').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); palSel = (palSel + (e.key === 'ArrowDown' ? 1 : -1) + palItems.length) % Math.max(1, palItems.length); $$('.pal-item').forEach((el, i) => el.classList.toggle('on', i === palSel)); $$('.pal-item')[palSel]?.scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter') runPalette(palSel);
  });
  $('#palList').addEventListener('click', (e) => { const it = e.target.closest('.pal-item'); if (it) runPalette(+it.dataset.i); });
  $('#palette').addEventListener('click', (e) => { if (e.target.id === 'palette') $('#palette').close(); });
}
