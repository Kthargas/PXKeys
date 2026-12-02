// Custom colors per key (firmware v7+): 8 palette colors + one palette slot per matrix position (row*8 + column).
import { LAYOUT_KEYS, MATRIX_COLS } from './layout-data.js';

export const PK_SLOTS = 8;
export const PK_POSITIONS = 112;        // 14 Zeilen × 8 Spalten
export const PK_MAP_BYTES = 42;         // 112 × 3 Bit
export const EFFECT_PK_STATIC = 57;     // Eigene Farben
export const EFFECT_PK_REACT = 58;      // Eigene Farben + Tastendruck
export const isPerKeyEffect = (fx) => fx === EFFECT_PK_STATIC || fx === EFFECT_PK_REACT;

export const DEFAULT_PALETTE = ['#1e3a8a', '#ef4444', '#f59e0b', '#eab308', '#22c55e', '#06b6d4', '#8b5cf6', '#ec4899'];
export const defaultPerKey = () => ({ pal: [...DEFAULT_PALETTE], map: new Array(PK_POSITIONS).fill(0) });

export const matrixIndex = (i) => { const [r, c] = LAYOUT_KEYS[i]; return r * MATRIX_COLS + c; };

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function hexToRgb(h) { const m = /^#?([0-9a-f]{6})$/i.exec(String(h)); const v = m ? parseInt(m[1], 16) : 0; return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }
export const rgbToHex = ([r, g, b]) => '#' + [r, g, b].map((x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join('');

/** RGB565 as in the firmware (red 5, green 6, blue 5 bits). */
export function hexTo565(h) { const [r, g, b] = hexToRgb(h); return ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3); }
export function rgb565ToHex(v) {
  const r = (v >> 11) & 31, g = (v >> 5) & 63, b = v & 31;
  return rgbToHex([(r << 3) | (r >> 2), (g << 2) | (g >> 4), (b << 3) | (b >> 2)]);
}

/** 3 bits per position, least significant bit first – the way the firmware reads it. */
export function packMap(map) {
  const out = new Uint8Array(PK_MAP_BYTES);
  for (let i = 0; i < PK_POSITIONS; i++) { const v = (map[i] || 0) & 7; for (let k = 0; k < 3; k++) if ((v >> k) & 1) { const b = i * 3 + k; out[b >> 3] |= 1 << (b & 7); } }
  return out;
}
export function unpackMap(bytes) {
  const map = new Array(PK_POSITIONS).fill(0);
  for (let i = 0; i < PK_POSITIONS; i++) { let v = 0; for (let k = 0; k < 3; k++) { const b = i * 3 + k; v |= ((bytes[b >> 3] >> (b & 7)) & 1) << k; } map[i] = v; }
  return map;
}

/** Validates/completes stored data (profiles, import) – always returns a valid object. */
export function normalizePerKey(pk) {
  const d = defaultPerKey(); if (!pk || typeof pk !== 'object') return d;
  const pal = Array.isArray(pk.pal) ? pk.pal.slice(0, PK_SLOTS).map((h, i) => (/^#[0-9a-f]{6}$/i.test(h) ? h.toLowerCase() : d.pal[i])) : d.pal;
  while (pal.length < PK_SLOTS) pal.push(d.pal[pal.length]);
  const map = Array.from({ length: PK_POSITIONS }, (_, i) => (Number.isInteger(pk.map?.[i]) ? pk.map[i] & 7 : 0));
  return { pal, map };
}
/** Color of the key (layout index) as hex. */
export const keyColor = (pk, i) => pk.pal[pk.map[matrixIndex(i)] & 7];
