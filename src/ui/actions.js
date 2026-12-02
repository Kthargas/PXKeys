import { describe } from '../keycodes.js';
import { LAYOUT_KEYS } from '../layout-data.js';
import { $, $$, N, defaultAt, esc, state, toast } from './core.js';
import { switchView } from './nav.js';
import { applyProfile, setAuto } from './profiles-ui.js';
import { setBrightness, setEffect } from './rgb.js';

// ---------- App-Aktionen (Tray-Menü und Aktionstasten) ----------
export const ACTION_TYPES = [
  { t: 'nextProfile', label: 'Nächstes Profil' },
  { t: 'prevProfile', label: 'Vorheriges Profil' },
  { t: 'profile', label: 'Bestimmtes Profil', needsProfile: true },
  { t: 'auto', label: 'Automatisches Wechseln an/aus' },
  { t: 'light', label: 'Beleuchtung an/aus' },
  { t: 'briUp', label: 'Heller' },
  { t: 'briDown', label: 'Dunkler' },
  { t: 'fxNext', label: 'Nächster Effekt' },
  { t: 'fxPrev', label: 'Vorheriger Effekt' },
];
export const actionLabel = (a) => {
  const t = ACTION_TYPES.find((x) => x.t === a?.t); if (!t) return 'Keine Aktion';
  if (t.needsProfile) { const p = state.profiles.find((q) => q.id === a.id); return `Profil: ${p ? p.name : '?'}`; }
  return t.label;
};

export function runAction(a) {
  if (!a) return;
  const ps = state.profiles, i = Math.max(0, ps.findIndex((p) => p.id === state.activeId));
  switch (a.t) {
    case 'nextProfile': case 'prevProfile': { if (ps.length < 2) { toast('Es gibt nur ein Profil'); return; } const p = ps[(i + (a.t === 'nextProfile' ? 1 : ps.length - 1)) % ps.length]; applyProfile(p, 'Manuell'); toast(`Profil: ${p.name}`); break; }
    case 'profile': { const p = ps.find((q) => q.id === a.id); if (p) { applyProfile(p, 'Manuell'); toast(`Profil: ${p.name}`); } break; }
    case 'auto': setAuto(!state.auto); break;
    case 'light': { if (!state.rgb) return; if (state.rgb.brightness > 0) { state.lightPrev = state.rgb.brightness; setBrightness(0); } else setBrightness(state.lightPrev || 200); break; }
    case 'briUp': case 'briDown': { if (!state.rgb) return; setBrightness(state.rgb.brightness + (a.t === 'briUp' ? 32 : -32)); break; }
    case 'bri': setBrightness(Math.round(Math.max(0, Math.min(100, a.v)) * 2.55)); break;
    case 'fxNext': if (state.rgb) setEffect(state.rgb.effect + 1); break;
    case 'fxPrev': if (state.rgb) setEffect(state.rgb.effect - 1); break;
    default: break;
  }
}

// ---------- Aktionstasten (PX1 … PX16) ----------
const KEY = 'pxkeys.actions';
const DEFAULT_ACTIONS = [{ t: 'prevProfile' }, { t: 'nextProfile' }, { t: 'light' }, { t: 'briDown' }, { t: 'briUp' }, { t: 'fxPrev' }, { t: 'fxNext' }, { t: 'auto' }];
export function loadActions() {
  let a = null; try { a = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* Standard */ }
  if (!Array.isArray(a)) a = DEFAULT_ACTIONS;
  return Array.from({ length: 16 }, (_, i) => (a[i] && ACTION_TYPES.some((t) => t.t === a[i].t) ? a[i] : null));
}
export const saveActions = (a) => localStorage.setItem(KEY, JSON.stringify(a));
export const actionSlotLabel = (n) => actionLabel(loadActions()[n]);
/** Die Tastatur meldet: Aktionstaste n wurde gedrückt/losgelassen. */
export function onActionKey(n, pressed) { if (pressed) runAction(loadActions()[n]); }

const where = (n) => {
  const code = 0x7e40 + n, out = [];
  (state.keymap || []).forEach((layer, l) => LAYOUT_KEYS.forEach(([r, c], i) => { if (layer[r][c] === code) out.push(`${describe(defaultAt(0, i)).cap || '?'} (Layer ${l})`); }));
  return out;
};
export function renderActionsView() {
  const box = $('#actionsBox'); if (!box) return;
  const acts = loadActions(), ps = state.profiles;
  box.innerHTML = acts.map((a, n) => {
    const w = where(n), sel = `<select data-n="${n}" data-f="t"><option value="">Keine Aktion</option>${ACTION_TYPES.map((t) => `<option value="${t.t}" ${a?.t === t.t ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select>`;
    const prof = a?.t === 'profile' ? `<select data-n="${n}" data-f="id">${ps.map((p) => `<option value="${esc(p.id)}" ${a.id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : '';
    return `<div class="act-row"><span class="act-cap">PX${n + 1}</span><div class="act-sel">${sel}${prof}</div><small class="act-where">${w.length ? 'Liegt auf: ' + esc(w.join(', ')) : 'Noch auf keiner Taste'}</small><button class="btn sm" data-put="${n}">Auf eine Taste legen</button></div>`;
  }).join('');
  $$('select', box).forEach((s) => (s.onchange = () => {
    const n = +s.dataset.n, list = loadActions();
    if (s.dataset.f === 't') list[n] = s.value ? (s.value === 'profile' ? { t: 'profile', id: ps[0]?.id } : { t: s.value }) : null; else list[n] = { t: 'profile', id: s.value };
    saveActions(list); renderActionsView();
  }));
  $$('[data-put]', box).forEach((b) => (b.onclick = () => { const n = +b.dataset.put; state.cat = 'actions'; switchView('keys'); import('./keyboard.js').then((k) => { k.renderTabs(); k.renderGrid(); }); toast(`Taste anklicken, dann „PX${n + 1}“ in der Liste wählen`); }));
}

// ---------- Tray-Schnellmenü ----------
let trayTimer = null;
export function syncTray() {
  if (!N?.trayState) return; clearTimeout(trayTimer);
  trayTimer = setTimeout(() => N.trayState({
    profiles: state.profiles.map((p) => ({ id: p.id, name: p.name })), activeId: state.activeId, auto: !!state.auto,
    brightness: state.rgb ? Math.round(state.rgb.brightness / 2.55) : null, connected: !!state.via,
  }), 150);
}
export function bindTray() {
  N?.onTrayAction?.((a) => { runAction(a); syncTray(); });
  syncTray();
}
