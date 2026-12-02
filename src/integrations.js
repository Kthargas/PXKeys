// Integrationen: berechnet, welche Tasten wie leuchten (reine Logik, ohne DOM und ohne Hardware).
import { LAYOUT_KEYS } from './layout-data.js';
import { DEFAULT_KEYMAP } from './default-keymap.js';

const idxOf = (code) => DEFAULT_KEYMAP[0].indexOf(code);
export const F_ROW = Array.from({ length: 12 }, (_, k) => idxOf(0x3a + k));             // F1 … F12
export const NUM_ROW = Array.from({ length: 10 }, (_, k) => idxOf(k < 9 ? 0x1e + k : 0x27)); // 1 … 0
export const DARK = [1, 1, 1]; // fast schwarz, überdeckt den Effekt (0,0,0 würde die Anzeige beenden)

export const DEFAULTS = {
  mic: { on: false, key: 13, blink: true },
  vol: { on: false },
  sys: { on: false, cpu: true, ram: true, gpu: true, scope: 'any' },
  idle: { on: false, lockMode: 'off', idleMin: 10, idleAction: 'dim', dimPct: 15 },
};

export function loadIntegrations(storage = globalThis.localStorage) {
  let saved = {}; try { saved = JSON.parse(storage.getItem('gmmk2.integrations') || '{}'); } catch { /* Standard */ }
  const out = {}; for (const k of Object.keys(DEFAULTS)) out[k] = { ...DEFAULTS[k], ...(saved[k] || {}) };
  return out;
}
export const saveIntegrations = (cfg, storage = globalThis.localStorage) => storage.setItem('gmmk2.integrations', JSON.stringify(cfg));

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Grün (leer) → Gelb → Rot (voll). */
export function levelColor(level) {
  const h = 120 * (1 - clamp(level)), f = (n) => { const k = (n + h / 60) % 6; return 1 - Math.max(0, Math.min(k, 4 - k, 1)); };
  return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)];
}
const scale = (c, m) => c.map((v) => Math.max(1, Math.round(v * m)));
const rainbow = (i, n) => { const h = (i / n) * 300, f = (x) => { const k = (x + h / 60) % 6; return 1 - Math.max(0, Math.min(k, 4 - k, 1)); }; return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)]; };

/**
 * ctx: { now, metrics:{cpu,ram,gpu}|null, audio:{vol,mute,micMute}|null, volUntil, testUntil, profileId, brightness (0-255) }
 * Rückgabe: Map<Tastenindex, [r,g,b]>. Reihenfolge der Ebenen: Auslastung < Mikrofon < Lautstärke < Test.
 */
export function composeIndicators(cfg, ctx) {
  const out = new Map(), bri = Math.max(0.35, (ctx.brightness ?? 255) / 255);
  const put = (idx, c, dark = false) => { if (idx >= 0) out.set(idx, dark ? DARK : scale(c, bri)); };

  if (cfg.sys.on && ctx.metrics && (cfg.sys.scope === 'any' || cfg.sys.scope === ctx.profileId)) {
    const seg = [['cpu', 0], ['ram', 4], ['gpu', 8]];
    for (const [key, start] of seg) {
      const v = ctx.metrics[key]; if (!cfg.sys[key] || v == null) continue;
      const level = clamp(v / 100), color = levelColor(level);
      for (let k = 0; k < 4; k++) { const frac = clamp(level * 4 - k); frac > 0 ? put(F_ROW[start + k], scale(color, 0.3 + 0.7 * frac)) : put(F_ROW[start + k], null, true); }
    }
  }
  if (cfg.mic.on && ctx.audio?.micMute === true) {
    const phase = !cfg.mic.blink || Math.floor(ctx.now / 500) % 2 === 0; put(cfg.mic.key, phase ? [255, 0, 0] : [70, 0, 0]);
  }
  if (cfg.vol.on && ctx.audio && ctx.now < (ctx.volUntil || 0)) {
    if (ctx.audio.mute) NUM_ROW.forEach((i) => put(i, [200, 0, 0]));
    else { const level = clamp((ctx.audio.vol ?? 0) / 100), color = levelColor(level * 0.9); NUM_ROW.forEach((i, k) => { const frac = clamp(level * 10 - k); frac > 0 ? put(i, scale(color, 0.35 + 0.65 * frac)) : put(i, null, true); }); }
  }
  if (ctx.now < (ctx.testUntil || 0)) { F_ROW.forEach((i, k) => put(i, rainbow(k, 12))); NUM_ROW.forEach((i, k) => put(i, rainbow(k, 10))); }
  return out;
}

/** Unterschiede zwischen zwei Anzeigezuständen als Firmware-Einträge; full=true sendet alles (Auffrischung). */
export function diffEntries(prev, next, full = false) {
  const entries = [], same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  for (const [idx, c] of next) if (full || !same(prev.get(idx), c)) { const [row, col] = LAYOUT_KEYS[idx]; entries.push({ row, col, r: c[0], g: c[1], b: c[2] }); }
  for (const idx of prev.keys()) if (!next.has(idx)) { const [row, col] = LAYOUT_KEYS[idx]; entries.push({ row, col, r: 0, g: 0, b: 0 }); }
  return entries;
}

/** Faktor für die Helligkeit (1 = normal, 0 = aus) bei Sperre/Leerlauf. */
export function dimFactor(cfg, { locked, idleSec }) {
  if (!cfg.idle.on) return 1;
  const dim = clamp(cfg.idle.dimPct / 100);
  if (locked && cfg.idle.lockMode !== 'none') return cfg.idle.lockMode === 'off' ? 0 : dim;
  if (cfg.idle.idleMin > 0 && idleSec >= cfg.idle.idleMin * 60) return cfg.idle.idleAction === 'off' ? 0 : dim;
  return 1;
}
