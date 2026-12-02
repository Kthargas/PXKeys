import { BASE_EFFECT_FIRST, DEFAULT_BASE, EFFECT_GROUPS, RGB_EFFECTS, effectMinFw } from '../config.js';
import { syncTray } from './actions.js';
import { hsvCss } from '../lightsim.js';
import { isPerKeyEffect, normalizePerKey } from '../perkey.js';
import { RGB_VALUE } from '../via.js';
import { $, $$, activeProfile, clone, deg, guard, saveProf, state, toast, view } from './core.js';
import { rt } from './integrations-ui.js';
import { renderProfList } from './profiles-ui.js';
import { t } from '../i18n.js';

// ---------- Lighting ----------
let rgbPending = {}, rgbTimer, persistTimer;
function rgbSend(id, ...vals) {
  rgbPending[id] = vals; clearTimeout(rgbTimer);
  rgbTimer = setTimeout(guard(async () => { const p = rgbPending; rgbPending = {}; for (const [k, v] of Object.entries(p)) await state.via.rgbSet(+k, ...v); }), 30);
  clearTimeout(persistTimer); persistTimer = setTimeout(persistActiveRgb, 500);
}
/** Manual lighting changes belong to the active profile. For the default profile they are also saved permanently to the keyboard. */
const persistActiveRgb = guard(async () => {
  const p = activeProfile(); if (!p || !state.rgb) return;
  p.rgb = clone(state.rgb); saveProf();
  if (p.isDefault && state.via && rt.dim === 1) await state.via.rgbSave();
  if (state.view === 'profiles') renderProfList();
});
export function refreshRgb() {
  syncTray();
  const r = state.rgb; if (!r) return;
  $('#rBri').value = r.brightness; $('#rSpd').value = r.speed; $('#rHue').value = r.hue; $('#rSat').value = r.sat;
  $('#vBri').textContent = Math.round(r.brightness / 2.55) + ' %'; $('#vSpd').textContent = Math.round(r.speed / 2.55) + ' %';
  $('#vHue').textContent = Math.round(deg(r.hue)) + '°'; $('#vSat').textContent = Math.round(r.sat / 2.55) + ' %';
  const col = hsvCss(deg(r.hue), r.sat / 255, 1), sw = $('#swatch'); sw.style.background = col; sw.style.setProperty('--glow', col.replace('rgb', 'rgba').replace(')', ',.5)'));
  $('#rSat').style.setProperty('--sat-col', hsvCss(deg(r.hue), 1, 1));
  const name = RGB_EFFECTS[r.effect]?.[0] ?? 'Effekt ' + r.effect;
  $('#fxName').textContent = name; $('#homeFx').textContent = name;
  $$('#fxList .chip').forEach((c) => c.classList.toggle('on', +c.dataset.id === r.effect));
  $('#homeBri').value = r.brightness; $('#homeSpd').value = r.speed;
  $('#homeBriVal').textContent = Math.round(r.brightness / 2.55) + ' %'; $('#homeSpdVal').textContent = Math.round(r.speed / 2.55) + ' %';
  refreshBase();
  const p = activeProfile(); $('#view-rgb .head p').textContent = p ? (p.isDefault ? t('Changes apply to the profile “{name}” and are saved permanently on the keyboard.', { name: p.name }) : t('Changes apply to the profile “{name}”.', { name: p.name })) : '';
}
export const baseOk = () => (state.fwDevice ?? 0) >= 4;
export const perKeyOk = () => (state.fwDevice ?? 0) >= 7;
const effectCount = () => { if (state.mode !== 'live') return RGB_EFFECTS.length; const fw = state.fwDevice ?? 0; return fw >= 7 ? RGB_EFFECTS.length : fw >= 5 ? 57 : fw >= 4 ? 48 : BASE_EFFECT_FIRST; };
export const setBrightness = (v) => { state.rgb.brightness = Math.max(0, Math.min(255, v)); rgbSend(RGB_VALUE.BRIGHTNESS, state.rgb.brightness); refreshRgb(); };
export const setEffect =(id) => { const n = effectCount(); state.rgb.effect = ((id % n) + n) % n; rgbSend(RGB_VALUE.EFFECT, state.rgb.effect); refreshRgb(); };
export function buildEffects() {
  const box = $('#fxList'); box.innerHTML = '';
  for (const [g, name] of Object.entries(EFFECT_GROUPS)) {
    const h = document.createElement('h4'); h.textContent = name; const w = document.createElement('div'); w.className = 'fx';
    RGB_EFFECTS.forEach(([label, grp], id) => { if (grp !== g) return; const b = document.createElement('button'); b.className = 'chip'; b.dataset.id = id; b.textContent = label; b.onclick = () => setEffect(id); if (state.mode === 'live' && (state.fwDevice ?? 0) < effectMinFw(id)) { b.disabled = true; b.title = t('This needs firmware v{v} (“Firmware” section).', { v: effectMinFw(id) }); } w.append(b); });
    box.append(h, w);
  }
}
export function bindRgbInputs() {
  const bind = (id, key, send) => $(id).addEventListener('input', (e) => { state.rgb[key] = +e.target.value; send(); refreshRgb(); });
  const sendBri = () => rgbSend(RGB_VALUE.BRIGHTNESS, state.rgb.brightness), sendSpd = () => rgbSend(RGB_VALUE.SPEED, state.rgb.speed), sendCol = () => rgbSend(RGB_VALUE.COLOR, state.rgb.hue, state.rgb.sat);
  bind('#rBri', 'brightness', sendBri); bind('#rSpd', 'speed', sendSpd); bind('#rHue', 'hue', sendCol); bind('#rSat', 'sat', sendCol);
  bind('#homeBri', 'brightness', sendBri); bind('#homeSpd', 'speed', sendSpd);
  $('#fxPrev').onclick = () => setEffect(state.rgb.effect - 1); $('#fxNext').onclick = () => setEffect(state.rgb.effect + 1);
  $('#rgbSave').onclick = saveRgbPermanently;
  const bb = (id, key) => $(id).addEventListener('input', (e) => { const b = (state.rgb.base = state.rgb.base || { ...DEFAULT_BASE }); b[key] = key === 'on' ? e.target.checked : +e.target.value; baseSend(); refreshRgb(); });
  bb('#baseOn', 'on'); bb('#baseHue', 'h'); bb('#baseSat', 's'); bb('#baseVal', 'v');
}
/** Send the base light to the keyboard (batched, because every change lands in the keyboard memory) and remember it in the active profile. */
function baseSend() {
  clearTimeout(state.baseTimer); state.baseTimer = setTimeout(guard(async () => { const b = state.rgb.base; if (!state.via || !b || !baseOk() && state.mode !== 'demo') return; state.lastBaseSent = JSON.stringify(b); await state.via.baseSet(b); }), 300);
  clearTimeout(persistTimer); persistTimer = setTimeout(persistActiveRgb, 700);
}
function refreshBase() {
  const box = $('#baseBox'), r = state.rgb; if (!box || !r) return;
  const show = r.effect >= BASE_EFFECT_FIRST && (baseOk() || state.mode === 'demo'); box.hidden = !show; if (!show) return;
  const b = r.base || DEFAULT_BASE;
  $('#baseOn').checked = !!b.on; $('#baseHue').value = b.h; $('#baseSat').value = b.s; $('#baseVal').value = b.v;
  $('#vBaseHue').textContent = Math.round(deg(b.h)) + '°'; $('#vBaseSat').textContent = Math.round(b.s / 2.55) + ' %'; $('#vBaseVal').textContent = Math.round(b.v / 2.55) + ' %';
  $('#baseSat').style.setProperty('--sat-col', hsvCss(deg(b.h), 1, 1)); box.classList.toggle('off', !b.on);
}
export const saveRgbPermanently = guard(async () => { await state.via.rgbSave(); toast(state.mode === 'demo' ? t('Demo: lighting “saved”') : t('Lighting saved permanently on the keyboard')); });
export async function applyRgb(p) {
  Object.assign(state.rgb, { effect: p.effect, brightness: p.brightness, speed: p.speed, hue: p.hue, sat: p.sat });
  const v = state.via; await v.rgbSet(RGB_VALUE.EFFECT, p.effect); await v.rgbSet(RGB_VALUE.BRIGHTNESS, p.brightness);
  await v.rgbSet(RGB_VALUE.SPEED, p.speed); await v.rgbSet(RGB_VALUE.COLOR, p.hue, p.sat);
  if (isPerKeyEffect(p.effect) && perKeyOk()) { const pk = normalizePerKey(p.perKey || state.rgb.perKey); state.rgb.perKey = pk; if (JSON.stringify(pk) !== state.lastPkSent) { state.lastPkSent = JSON.stringify(pk); await v.perKeySet(pk); } }
  else if (p.perKey) state.rgb.perKey = normalizePerKey(p.perKey);
  if (p.effect >= BASE_EFFECT_FIRST && (baseOk() || state.mode === 'demo')) { const b = { ...(p.base || DEFAULT_BASE) }; state.rgb.base = b; if (JSON.stringify(b) !== state.lastBaseSent) { state.lastBaseSent = JSON.stringify(b); await v.baseSet(b); } }
  else if (p.base) state.rgb.base = { ...p.base };
  refreshRgb();
}
