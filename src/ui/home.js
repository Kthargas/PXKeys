import { icon } from '../icons.js';
import { syncTray } from './actions.js';
import { drawMini, hsvCss, lightHSV } from '../lightsim.js';
import { $, $$, N, accentBg, activeProfile, esc, fmtFw, keyPos, prettyApp, profile, state, view } from './core.js';
import { refreshOwner } from './keyboard.js';
import { renderProfiles } from './profiles-ui.js';
import { refreshRgb } from './rgb.js';
import { t } from '../i18n.js';

// ---------- Home, sidebar, statistics ----------
export function refreshSide() {
  const p = activeProfile(); if (!p) return;
  $('#sideProfile').innerHTML = `<span class="pdot" style="background:${accentBg(p.accent)}">${icon(p.icon, 16)}</span><div><small>${t('Active profile')}</small><b>${esc(p.name)}</b></div>`;
}
export function refreshHome() {
  const p = activeProfile(); if (!p) return;
  $('#heroProfile').textContent = p.name; $('#heroReason').textContent = state.reason; $('#autoToggle').checked = state.auto; $('#autoToggle2').checked = state.auto; renderStats();
}
export function renderStats() {
  const live = state.mode === 'live';
  const cards = [
    ['zap', t('Connection'), live ? t('Connected') : state.mode === 'demo' ? t('Demo mode') : t('Not connected')],
    ['monitor', t('Active program'), state.fg ? prettyApp(state.fg) : N ? '–' : t('desktop app only')],
    ['cpu', t('Firmware'), live ? fmtFw(state.fwDevice) : '–'],
    ['layers', t('Layers · Profiles'), `${state.layers} · ${state.profiles.length}`],
  ];
  $('#stats').innerHTML = cards.map(([i, l, v]) => `<div class="card stat-card"><div class="ico">${icon(i, 20)}</div><div><small>${l}</small><b>${esc(v)}</b></div></div>`).join('');
}
export function refreshDevice() {
  const live = state.mode === 'live';
  $('#dot').className = 'dot ' + (live ? 'live' : 'demo'); $('#devName').textContent = live ? 'GMMK2 96 % ISO' : t('Demo keyboard');
  $('#devSub').textContent = live ? `VIA ${state.protocol} · ${t('Firmware')} ${fmtFw(state.fwDevice)}` : t('Simulation'); $('#connectBtn').hidden = live;
}
export function refreshAll() { syncTray(); refreshHome(); refreshSide(); refreshOwner(); refreshRgb(); if (state.view === 'profiles') renderProfiles(); }

// ---------- Light animation (preview) ----------
let lastFrame = 0, lastAmb = 0;
export function lightLoop(ts) {
  requestAnimationFrame(lightLoop);
  if (document.hidden || ts - lastFrame < 40 || !state.rgb) return; lastFrame = ts;
  const rgb = state.rgb, t = ts / 1000;
  const paint = (els, strength) => els.forEach((el, i) => {
    const [h, s, v] = lightHSV(rgb, t, keyPos[i][0], keyPos[i][1], i), on = v > 0.03;
    el.style.setProperty('--lc', on ? hsvCss(h, s, Math.max(v, 0.15)) : 'transparent'); el.style.setProperty('--gl', on ? (v * strength).toFixed(1) : '0');
  });
  if (state.view === 'home') paint(view.homeEls, 18); else if (state.view === 'keys') paint(view.keyEls, 7);
  if (state.view === 'rgb') drawMini($('#rgbPreview'), rgb, t);
  if (state.view === 'profiles') $$('canvas[data-pid]').forEach((c) => { const p = profile(c.dataset.pid); if (p) drawMini(c, p.rgb || rgb, t); });
  if (ts - lastAmb > 250) {
    lastAmb = ts; const [h, s, v] = lightHSV(rgb, t, 0.5, 0.45, 40), m = hsvCss(h, Math.max(s, 0.5), 1).match(/\d+/g);
    const root = document.documentElement.style; root.setProperty('--amb', m.join(',')); root.setProperty('--amb-a', v > 0.03 ? Math.min(1, v * 1.1).toFixed(2) : '0');
  }
}
