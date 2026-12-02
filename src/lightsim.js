// Annäherung der QMK-RGB-Matrix-Effekte für die Vorschau (keine 1:1-Kopie, aber im gleichen Charakter).
import { LAYOUT_KEYS } from './layout-data.js';
import { hexToRgb, isPerKeyEffect, keyColor } from './perkey.js';

const W = 19.25, H = 6.25, TAU = Math.PI * 2;
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const wrap = (h) => ((h % 360) + 360) % 360;
const hsv2rgb = (h, s, v) => { const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; };
const rgb2hsv = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
  if (d > 0) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [wrap(h * 60), mx === 0 ? 0 : d / mx, mx]; };


// ---- Effekte mit Basislicht (ab ID 45): gleiche Formeln wie in der Firmware, mit simulierten Tastendrücken ----
const U = 11.64; // LED-Einheiten pro Taste
const fade = (tk, life) => (tk >= life ? 0 : 1 - tk / life);
let hitCache = { ms: -1, spd: -1, v: null };
/** ~1,8 simulierte Tastendrücke pro Sekunde auf zufälligen Tasten, neueste zuerst. */
function simHits(ms, spd) {
  if (hitCache.ms === ms && hitCache.spd === spd) return hitCache.v;
  const out = [], rate = 1.8, n0 = Math.floor((ms / 1000) * rate);
  for (let n = n0; n > n0 - 22; n--) {
    const age = ms / 1000 - n / rate; if (age < 0) continue;
    const k = Math.floor(hash(n * 7.3) * LAYOUT_KEYS.length), [, , x, y, w, h] = LAYOUT_KEYS[k];
    out.push({ k, x: (x + w / 2) * U, y: (y + h / 2) * U, age, tick: (age * 1000 * (spd + 1)) / 256 });
  }
  hitCache = { ms, spd, v: out }; return out;
}
const RING = (dx, dy, tk) => { const diff = Math.abs(Math.hypot(dx, dy) - tk / 2); return diff >= 28 ? 0 : (1 - diff / 28) * fade(tk, 400); };
const HIT_FN = {
  46: RING, 53: RING,
  48: (dx, dy, tk) => { const d = Math.hypot(dx, dy), r = tk / 2, f = fade(tk, 500); return d <= r ? f : d <= r + 10 ? (f * (r + 10 - d)) / 10 : 0; },
  49: (dx, dy, tk) => { const d = Math.hypot(dx, dy); return d >= 30 ? 0 : (1 - d / 30) * fade(tk, 450); },
  50: (dx, dy, tk) => { const ax = Math.abs(dx), ay = Math.abs(dy), ext = tk / 2 + 12, col = ax < 7 && ay <= ext, row = ay < 6 && ax <= ext; return !col && !row ? 0 : (1 - ((col ? ay : ax) * 0.627) / (ext + 1)) * fade(tk, 450); },
  51: (dx, dy, tk) => { const diff = Math.abs(Math.abs(dx) + Math.abs(dy) - tk / 2); return diff >= 24 ? 0 : (1 - diff / 24) * fade(tk, 420); },
};
function baseEffect(rgb, t, nx, ny, idx) {
  const { effect: fx, brightness, speed, hue, sat } = rgb, v0 = brightness / 255, s0 = sat / 255, ms = t * 1000, spd = speed + 1;
  const b = rgb.base || { on: false, h: 170, s: 255, v: 90 };
  let baseC = b.on ? hsv2rgb((b.h / 255) * 360, b.s / 255, (b.v / 255) * v0) : [0, 0, 0], reactC = hsv2rgb((hue / 255) * 360, s0, v0), amp = 0;
  const X = nx * KB_W * U, Y = ny * KB_H * U;
  if (fx === 45 || fx === 47 || fx === 56) { // Blitz an der gedrückten Taste
    const hit = simHits(ms, speed).find((h) => h.k === idx);
    if (hit) { const slow = fx === 47 ? 4 : 1, off = (hit.age * 1000 * (Math.floor(spd / slow) + 1)) / 256; amp = off >= 255 ? 0 : (255 - off) / 255; }
    if (fx === 56) { const k = 90 + ((128 + 127 * Math.sin(((Math.floor((ms * spd) / 512) & 255) / 256) * 2 * Math.PI)) * 165) / 256; baseC = baseC.map((c) => (c * k) / 255); }
  } else if (fx === 52) { // Heatmap: Wärme summiert sich und kühlt ab
    let heat = 0; for (const h of simHits(ms, speed)) { const d = Math.hypot(X - h.x, Y - h.y); if (d < 26) heat += Math.max(0, (70 - d * 2) / 255 - h.age / 15.3); } amp = Math.min(1, heat);
  } else if (fx === 54) { // Funken ohne Tastendruck
    const tt = Math.floor((ms * spd) / 128), x = (tt + idx * 733) >>> 0, ph = x & 1023, cyc = x >>> 10;
    const on = ((((Math.imul(cyc, 2654435761) ^ Math.imul(idx, 40503)) >>> 0) >>> 11) & 3) === 0; amp = on && ph < 255 ? (255 - ph) / 255 : 0;
  } else if (fx === 55) { // Scanner
    const m = Math.floor((ms * spd) / 256) % 1000, pos = ((m < 500 ? m : 1000 - m) * 224) / 500, d = Math.abs(X - pos); amp = d < 28 ? 1 - d / 28 : 0;
  } else { // Ringe, Splash, Fleck, Kreuz, Raute, Regenbogen
    const fn = HIT_FN[fx] || HIT_FN[46]; let bestHue = 0;
    for (const h of simHits(ms, speed)) { if (h.tick > 700) continue; const dx = X - h.x, dy = Y - h.y, a = fn(dx, dy, h.tick); if (a > amp) { amp = a; bestHue = (Math.hypot(dx, dy) * 3 + h.tick / 2) % 256; } }
    if (fx === 53 && amp > 0) reactC = hsv2rgb((bestHue / 255) * 360, 1, v0);
  }
  return rgb2hsv([0, 1, 2].map((i) => baseC[i] * (1 - amp) + reactC[i] * amp));
}

/** Eigene Farben (57) und mit Tastendruck-Blitz (58). */
function perKeyEffect(rgb, t, idx) {
  const v0 = rgb.brightness / 255, ms = t * 1000, pk = rgb.perKey;
  const b = rgb.base || { on: false, h: 170, s: 255, v: 90 };
  let c = pk ? hexToRgb(keyColor(pk, idx)).map((x) => (x / 255) * v0) : b.on ? hsv2rgb((b.h / 255) * 360, b.s / 255, (b.v / 255) * v0) : [0, 0, 0];
  if (rgb.effect === 58) {
    const hit = simHits(ms, rgb.speed).find((h) => h.k === idx);
    if (hit) { const off = (hit.age * 1000 * (rgb.speed + 2)) / 256, amp = off >= 255 ? 0 : (255 - off) / 255, r = hsv2rgb((rgb.hue / 255) * 360, rgb.sat / 255, v0); c = c.map((x, i) => x * (1 - amp) + r[i] * amp); }
  }
  return rgb2hsv(c);
}

/** Liefert [hue 0-360, sat 0-1, val 0-1] für eine Taste an Position (nx, ny ∈ 0..1) zur Zeit t (Sekunden). */
export function lightHSV(rgb, t, nx, ny, idx = 0) {
  const { effect: fx, brightness, speed, hue, sat } = rgb;
  const v0 = brightness / 255, s0 = sat / 255, base = (hue / 255) * 360;
  const sp = 0.25 + (speed / 255) * 2.4, tt = t * sp;
  const dx = nx - 0.5, dy = (ny - 0.5) * 0.55, dist = Math.hypot(dx, dy) * 2, ang = Math.atan2(dy, dx);
  if (fx === 0) return [0, 0, 0];
  if (isPerKeyEffect(fx)) return perKeyEffect(rgb, t, idx);
  if (fx >= 45) return baseEffect(rgb, t, nx, ny, idx);
  if (fx <= 2) return [base, s0, v0];
  if (fx === 3) return [wrap(base + ny * 70), s0, v0];
  if (fx === 4) return [wrap(base + nx * 70), s0, v0];
  if (fx === 5) return [base, s0, v0 * (0.5 + 0.5 * Math.sin(tt * 2.2 - Math.PI / 2))];
  if (fx >= 6 && fx <= 11) {
    const pos = fx <= 7 ? nx : fx <= 9 ? ang / TAU + 0.5 : (ang / TAU + 0.5 + dist * 0.5) % 1;
    const band = Math.max(0, 1 - Math.abs(((pos - tt * 0.25) % 1 + 1) % 1 - 0.5) * 3.2);
    return fx % 2 === 0 ? [base, s0 * (0.25 + 0.75 * band), v0] : [base, s0, v0 * (0.2 + 0.8 * band)];
  }
  if (fx === 12) return [wrap(tt * 60), s0, v0];
  if (fx === 13) return [wrap(tt * 60 + nx * 360), s0, v0];
  if (fx === 14) return [wrap(tt * 60 + ny * 360), s0, v0];
  if (fx === 15) return [wrap(tt * 60 + (Math.abs(dx) * 2 + ny) * 180), s0, v0];
  if (fx === 16 || fx === 17) return [wrap(tt * 60 - dist * 220), s0, v0];
  if (fx === 18) return [wrap(tt * 60 + (ang / TAU) * 360), s0, v0];
  if (fx === 19) return [wrap(tt * 60 + (ang / TAU) * 360 + dist * 200), s0, v0];
  if (fx >= 20 && fx <= 22) return [wrap(tt * 50 + (ang / TAU) * 360 * (fx === 22 ? 2 : 1)), s0, v0];
  if (fx === 23 || fx === 24) {
    const r = hash(idx + Math.floor(tt * 1.4 + hash(idx) * 7)), ph = (tt * 1.4 + hash(idx) * 7) % 1;
    return [fx === 24 ? r * 360 : base, s0, v0 * (r > 0.78 ? Math.max(0.08, 1 - ph) : 0.08)];
  }
  if (fx === 25) return [wrap(base + Math.sin(tt * 1.6) * 40), s0, v0];
  if (fx === 26) return [wrap(base + Math.sin(tt * 1.6 + nx * 2) * 60), s0, v0];
  if (fx === 27) return [wrap(base + Math.sin(nx * 7 + tt * 2) * 50), s0, v0];
  if (fx >= 28 && fx <= 30) { const r = hash(idx * 3 + Math.floor(tt * 6)); return [wrap(base + r * 120), s0, v0 * (0.15 + 0.85 * r)]; }
  if (fx === 31) return [wrap(base + 200), s0, v0 * 0.3];
  if (fx === 32) { const c = (idx % 18) * 0.7, d = ((tt * 3 + c * 4) % 7) / 7; return [130, 1, v0 * (idx * 0 + Math.max(0.05, 1 - d))]; }
  return [base, s0, v0 * 0.35]; // reaktive Effekte: ruhige Grundfarbe
}

export const hsvCss = (h, s, v) => {
  const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return `rgb(${Math.round(f(5) * 255)},${Math.round(f(3) * 255)},${Math.round(f(1) * 255)})`;
};

/** Zeichnet die Tastatur als Miniatur auf ein Canvas. */
export function drawMini(canvas, rgb, t) {
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height, u = Math.min(w / W, h / H);
  const ox = (w - W * u) / 2, oy = (h - H * u) / 2;
  ctx.clearRect(0, 0, w, h);
  LAYOUT_KEYS.forEach(([, , x, y, kw, kh], i) => {
    const [hh, ss, vv] = lightHSV(rgb, t, (x + kw / 2) / W, (y + kh / 2) / H, i);
    ctx.fillStyle = vv < 0.02 ? '#161a25' : hsvCss(hh, ss, Math.max(0.12, vv));
    ctx.beginPath(); ctx.roundRect(ox + x * u + 0.6, oy + y * u + 0.6, kw * u - 1.2, kh * u - 1.2, Math.max(1, u * 0.18)); ctx.fill();
  });
}
export const KB_W = W, KB_H = H;
