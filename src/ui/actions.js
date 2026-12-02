import { describe } from '../keycodes.js';
import { LAYOUT_KEYS } from '../layout-data.js';
import { $, $$, N, defaultAt, esc, state, toast } from './core.js';
import { switchView } from './nav.js';
import { applyProfile, setAuto } from './profiles-ui.js';
import { setBrightness, setEffect } from './rgb.js';
import { t, t as tr } from '../i18n.js';

// ---------- App actions (tray menu and action keys) ----------
export const ACTION_TYPES = [
  { t: 'nextProfile', label: t('Next profile') },
  { t: 'prevProfile', label: t('Previous profile') },
  { t: 'profile', label: t('Specific profile'), needsProfile: true },
  { t: 'auto', label: t('Automatic switching on/off') },
  { t: 'light', label: t('Lighting on/off') },
  { t: 'briUp', label: t('Brighter') },
  { t: 'briDown', label: t('Dimmer') },
  { t: 'fxNext', label: t('Next effect') },
  { t: 'fxPrev', label: t('Previous effect') },
];
export const actionLabel = (a) => {
  const t = ACTION_TYPES.find((x) => x.t === a?.t); if (!t) return tr('No action');
  if (t.needsProfile) { const p = state.profiles.find((q) => q.id === a.id); return tr('Profile: {name}', { name: p ? p.name : '?' }); }
  return t.label;
};

export function runAction(a) {
  if (!a) return;
  const ps = state.profiles, i = Math.max(0, ps.findIndex((p) => p.id === state.activeId));
  switch (a.t) {
    case 'nextProfile': case 'prevProfile': { if (ps.length < 2) { toast(t('There is only one profile')); return; } const p = ps[(i + (a.t === 'nextProfile' ? 1 : ps.length - 1)) % ps.length]; applyProfile(p, t('Manual')); toast(t('Profile: {name}', { name: p.name })); break; }
    case 'profile': { const p = ps.find((q) => q.id === a.id); if (p) { applyProfile(p, t('Manual')); toast(t('Profile: {name}', { name: p.name })); } break; }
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
/** The keyboard reports: action key n was pressed/released. */
export function onActionKey(n, pressed) { if (pressed) runAction(loadActions()[n]); }

const where = (n) => {
  const code = 0x7e40 + n, out = [];
  (state.keymap || []).forEach((layer, l) => LAYOUT_KEYS.forEach(([r, c], i) => { if (layer[r][c] === code) out.push(`${describe(defaultAt(0, i)).cap || '?'} (${t('Layer {n}', { n: l })})`); }));
  return out;
};
export function renderActionsView() {
  const box = $('#actionsBox'); if (!box) return;
  const acts = loadActions(), ps = state.profiles;
  box.innerHTML = acts.map((a, n) => {
    const w = where(n), sel = `<select data-n="${n}" data-f="t"><option value="">${t('No action')}</option>${ACTION_TYPES.map((t) => `<option value="${t.t}" ${a?.t === t.t ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select>`;
    const prof = a?.t === 'profile' ? `<select data-n="${n}" data-f="id">${ps.map((p) => `<option value="${esc(p.id)}" ${a.id === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : '';
    return `<div class="act-row"><span class="act-cap">PX${n + 1}</span><div class="act-sel">${sel}${prof}</div><small class="act-where">${w.length ? esc(t('Sits on: {keys}', { keys: w.join(', ') })) : t('Not on any key yet')}</small><button class="btn sm" data-put="${n}">${t('Put on a key')}</button></div>`;
  }).join('');
  $$('select', box).forEach((s) => (s.onchange = () => {
    const n = +s.dataset.n, list = loadActions();
    if (s.dataset.f === 't') list[n] = s.value ? (s.value === 'profile' ? { t: 'profile', id: ps[0]?.id } : { t: s.value }) : null; else list[n] = { t: 'profile', id: s.value };
    saveActions(list); renderActionsView();
  }));
  $$('[data-put]', box).forEach((b) => (b.onclick = () => { const n = +b.dataset.put; state.cat = 'actions'; switchView('keys'); import('./keyboard.js').then((k) => { k.renderTabs(); k.renderGrid(); }); toast(t('Click a key, then pick “PX{n}” in the list', { n: n + 1 })); }));
}

// ---------- Tray quick menu ----------
let trayTimer = null;
export function syncTray() {
  if (!N?.trayState) return; clearTimeout(trayTimer);
  trayTimer = setTimeout(() => N.trayState({
    profiles: state.profiles.map((p) => ({ id: p.id, name: p.name })), activeId: state.activeId, auto: !!state.auto,
    brightness: state.rgb ? Math.round(state.rgb.brightness / 2.55) : null, connected: !!state.via,
    labels: { open: t('Open PXKeys'), profile: t('Profile'), auto: t('Switch automatically by program'), brightness: t('Brightness'), light: t('Lighting on/off'), active: t('Active profile: {name}', { name: '{name}' }), none: t('No profile active'), quit: t('Quit') },
  }), 150);
}
export function bindTray() {
  N?.onTrayAction?.((a) => { runAction(a); syncTray(); });
  syncTray();
}
