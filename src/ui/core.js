import { LAYER_COUNT } from '../config.js';
import { DEFAULT_KEYMAP } from '../default-keymap.js';
import { icon } from '../icons.js';
import { LAYOUT_KEYS } from '../layout-data.js';
import { KB_H, KB_W } from '../lightsim.js';
import { POPULAR_APPS, loadProfiles, normalizeExe, saveProfiles } from '../profiles.js';
import { t } from '../i18n.js';

export const U = 46;
export const N = window.studioNative; // only available in the desktop app
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const hex = (c) => '0x' + c.toString(16).toUpperCase().padStart(4, '0');
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// The keyboard reports an internal firmware revision (7 = first public release). Users see release numbers: revision 7 is v1,
// older development revisions show as v0.x.
export const fwShow = (rev) => (rev >= 7 ? String(rev - 6) : '0.' + rev);
export const fmtFw = (v) => (v == null ? 'unknown' : 'v' + fwShow(v));
export const defaultAt = (l, i) => (DEFAULT_KEYMAP[l] ? DEFAULT_KEYMAP[l][i] : 1);
export const keyPos = LAYOUT_KEYS.map(([, , x, y, w, h]) => [(x + w / 2) / KB_W, (y + h / 2) / KB_H]);
export const deg = (hue255) => (hue255 / 255) * 360;

export const state = {
  baseTimer: null, lastBaseSent: '', lastPkSent: '', lightPrev: 0, liveLayer: null, via: null, mode: 'none', layers: LAYER_COUNT, keymap: null, layer: 0, sel: null, rgb: null, capture: false, view: 'home',
  seen: new Set(), sim: null, protocol: 0, cat: 'letters', query: '', fwDevice: null, fwInfo: null, flashing: false,
  profiles: loadProfiles(), activeId: 'default', reason: t('Default profile – applies when no other profile matches'), fg: '', auto: localStorage.getItem('gmmk2.auto') !== '0',
  selProfile: 'default', creating: false, baseKeymap: null, keymapOwner: null, settings: null, procs: null, applyChain: Promise.resolve(), defTimer: null,
};
export const view = { keyEls: [], testEls: [], homeEls: [], colorEls: [] };
export const profile = (id) => state.profiles.find((p) => p.id === id);
export const activeProfile = () => profile(state.activeId) || state.profiles.find((p) => p.isDefault);
export const saveProf = () => saveProfiles(state.profiles);
export const prettyApp = (exe) => { const e = normalizeExe(exe); const hit = POPULAR_APPS.find((a) => a.exes.includes(e)); return hit ? hit.name : e ? e.charAt(0).toUpperCase() + e.slice(1) : '–'; };
export const accentBg = (h) => `linear-gradient(135deg,hsl(${h} 95% 68%),hsl(${h + 55} 85% 62%))`;

// ---------- Hilfen ----------
let toastTimer;
export function toast(msg, bad = false) {
  const t = $('#toast'); t.innerHTML = `${icon(bad ? 'info' : 'check', 16)} <span style="margin-left:8px">${esc(msg)}</span>`; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), bad ? 4800 : 2400);
}
export function ask(title, text, ok = 'OK') {
  return new Promise((res) => { const d = $('#dlg'); $('#dlgTitle').textContent = title; $('#dlgText').textContent = text; $('#dlgOk').textContent = ok; d.onclose = () => res(d.returnValue === 'ok'); d.showModal(); });
}
export const guard = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { console.error(e); toast(e.message || String(e), true); } };
