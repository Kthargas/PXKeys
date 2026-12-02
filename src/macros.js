// QMK/VIA macros: steps <-> bytes (pure logic, no DOM and no hardware).
//
// Format in the keyboard's macro memory (macros separated by 0x00):
//   0x01 0x01 <kc>        tap key              0x01 0x02 <kc>   press key
//   0x01 0x03 <kc>        release key          0x01 0x04 <ms digits> '|'   pause
//   other bytes          ASCII characters the firmware types with a US keyboard layout
// On a PC with a German layout, US characters partly produce other letters (y/z, special characters).
// So characters that are the same in both layouts are stored as a single byte (saves space),
// all others as key presses matching the layout.

export const KC = { SHIFT: 0xe1, ALTGR: 0xe6, CTRL: 0xe0, ALT: 0xe2, GUI: 0xe3, ENTER: 0x28, TAB: 0x2b, SPACE: 0x2c };
export const MACRO_KEYCODE_BASE = 0x7700; // M0 = 0x7700, M1 = 0x7701 …

// Deutsches Layout: Zeichen -> [Tastencode (US-Position), Modifikator, Totzeichen?]
const DE = {};
const put = (chars, kcs, mod = null, dead = false) => [...chars].forEach((c, i) => { DE[c] = [Array.isArray(kcs) ? kcs[i] : kcs + i, mod, dead]; });
'abcdefghijklmnopqrstuvwxyz'.split('').forEach((c, i) => { DE[c] = [0x04 + i, null, false]; DE[c.toUpperCase()] = [0x04 + i, 'shift', false]; });
DE.y = [0x1d, null, false]; DE.Y = [0x1d, 'shift', false]; DE.z = [0x1c, null, false]; DE.Z = [0x1c, 'shift', false]; // y/z vertauscht
put('1234567890', 0x1e); // 1..9 = 0x1e..0x26, 0 = 0x27
DE['0'] = [0x27, null, false];
put('!"§$%&/()=', [0x1e, 0x1f, 0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27], 'shift');
DE['ß'] = [0x2d, null, false]; DE['?'] = [0x2d, 'shift', false];
DE['´'] = [0x2e, null, true]; DE['`'] = [0x2e, 'shift', true];
DE['ü'] = [0x2f, null, false]; DE['Ü'] = [0x2f, 'shift', false];
DE['+'] = [0x30, null, false]; DE['*'] = [0x30, 'shift', false]; DE['~'] = [0x30, 'altgr', false];
DE['#'] = [0x32, null, false]; DE["'"] = [0x32, 'shift', false];
DE['ö'] = [0x33, null, false]; DE['Ö'] = [0x33, 'shift', false];
DE['ä'] = [0x34, null, false]; DE['Ä'] = [0x34, 'shift', false];
DE['^'] = [0x35, null, true]; DE['°'] = [0x35, 'shift', false];
DE[','] = [0x36, null, false]; DE[';'] = [0x36, 'shift', false];
DE['.'] = [0x37, null, false]; DE[':'] = [0x37, 'shift', false];
DE['-'] = [0x38, null, false]; DE['_'] = [0x38, 'shift', false];
DE['<'] = [0x64, null, false]; DE['>'] = [0x64, 'shift', false]; DE['|'] = [0x64, 'altgr', false];
DE[' '] = [KC.SPACE, null, false];
DE['@'] = [0x14, 'altgr', false]; DE['€'] = [0x08, 'altgr', false]; DE['µ'] = [0x10, 'altgr', false];
DE['{'] = [0x24, 'altgr', false]; DE['['] = [0x25, 'altgr', false]; DE[']'] = [0x26, 'altgr', false]; DE['}'] = [0x27, 'altgr', false]; DE['\\'] = [0x2d, 'altgr', false];
DE['²'] = [0x1f, 'altgr', false]; DE['³'] = [0x20, 'altgr', false];

// Same in the German and US layout (and typed the same without a modifier): storable as one byte.
const SAME_IN_DE = /^[a-xA-X0-9 .,]$/;
const delayBytes = (ms) => [0x01, 0x04, ...String(Math.max(0, Math.min(99999, Math.round(ms)))).split('').map((c) => c.charCodeAt(0)), 0x7c];
const tap = (kc) => [0x01, 0x01, kc], down = (kc) => [0x01, 0x02, kc], up = (kc) => [0x01, 0x03, kc];

/** Text -> bytes. layout 'de' or 'us'. Returns { bytes, skipped } (characters that cannot be typed). */
export function encodeText(text, layout = 'de') {
  const bytes = [], skipped = [];
  for (const ch of String(text).normalize('NFC')) {
    if (ch === '\n') { bytes.push(...tap(KC.ENTER)); continue; }
    if (ch === '\t') { bytes.push(...tap(KC.TAB)); continue; }
    if (layout === 'us') { const c = ch.charCodeAt(0); if (c >= 0x20 && c < 0x7f) bytes.push(c); else skipped.push(ch); continue; }
    if (SAME_IN_DE.test(ch)) { bytes.push(ch.charCodeAt(0)); continue; }
    const m = DE[ch]; if (!m) { skipped.push(ch); continue; }
    const [kc, mod, dead] = m, modKc = mod === 'shift' ? KC.SHIFT : mod === 'altgr' ? KC.ALTGR : null;
    if (modKc) bytes.push(...down(modKc)); bytes.push(...tap(kc)); if (modKc) bytes.push(...up(modKc));
    if (dead) bytes.push(...tap(KC.SPACE)); // dead keys only become visible with a space
  }
  return { bytes, skipped };
}

/** Steps -> bytes. Step: {t:'text',v} | {t:'tap'|'down'|'up',kc} | {t:'combo',mods:[kc…],kc} | {t:'delay',ms} | {t:'repeat',n,k} | {t:'raw',bytes:[…]}
 *  'repeat' repeats the next k steps n times (expanded when saving, so it needs the corresponding space). */
export function encodeSteps(steps, layout = 'de') {
  const bytes = [], skipped = [];
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (s.t === 'repeat') {
      const k = Math.max(1, Math.min(20, s.k | 0)), n = Math.max(1, Math.min(99, s.n | 0));
      const inner = encodeSteps(steps.slice(i + 1, i + 1 + k).filter((x) => x.t !== 'repeat'), layout);
      for (let r = 0; r < n; r++) bytes.push(...inner.bytes);
      skipped.push(...inner.skipped); i += k; continue;
    }
    if (s.t === 'text') { const r = encodeText(s.v || '', layout); bytes.push(...r.bytes); skipped.push(...r.skipped); }
    else if (s.t === 'tap') bytes.push(...tap(s.kc));
    else if (s.t === 'down') bytes.push(...down(s.kc));
    else if (s.t === 'up') bytes.push(...up(s.kc));
    else if (s.t === 'combo') { for (const m of s.mods || []) bytes.push(...down(m)); bytes.push(...tap(s.kc)); for (const m of [...(s.mods || [])].reverse()) bytes.push(...up(m)); }
    else if (s.t === 'delay') bytes.push(...delayBytes(s.ms));
    else if (s.t === 'raw') bytes.push(...s.bytes);
  }
  return { bytes, skipped };
}

/** Bytes -> steps (for macros already on the keyboard). Unknown content is kept as 'raw'. */
export function decodeBytes(bytes) {
  const steps = []; let text = '';
  const flush = () => { if (text) { steps.push({ t: 'text', v: text }); text = ''; } };
  for (let i = 0; i < bytes.length;) {
    const b = bytes[i];
    if (b !== 0x01) { text += String.fromCharCode(b); i++; continue; }
    flush(); const cmd = bytes[i + 1];
    if (cmd >= 1 && cmd <= 3 && i + 2 < bytes.length) { steps.push({ t: ['tap', 'down', 'up'][cmd - 1], kc: bytes[i + 2] }); i += 3; }
    else if (cmd === 4) { let j = i + 2, d = ''; while (j < bytes.length && bytes[j] !== 0x7c) d += String.fromCharCode(bytes[j++]); steps.push({ t: 'delay', ms: Number(d) || 0 }); i = j + 1; }
    else { steps.push({ t: 'raw', bytes: bytes.slice(i, i + 3) }); i += 3; }
  }
  flush(); return steps;
}

/** Memory (bytes) -> list of macros (count of them), separated by 0x00. */
export function splitMacros(buf, count) {
  const out = []; let cur = [];
  for (const b of buf) { if (out.length >= count) break; if (b === 0) { out.push(cur); cur = []; } else cur.push(b); }
  while (out.length < count) out.push([]);
  return out;
}
/** Macros (each a byte array) -> memory image of the given size; throws on overflow. */
export function joinMacros(macros, size) {
  const flat = []; for (const m of macros) flat.push(...m, 0);
  if (flat.length > size) throw new Error(`The macros need ${flat.length} bytes, only ${size} are available on the keyboard.`);
  const out = new Uint8Array(size); out.set(flat); return out;
}
export const usedBytes = (macros) => macros.reduce((n, m) => n + m.length + 1, 0);

export function loadMacros(count, storage = globalThis.localStorage) {
  let saved = []; try { saved = JSON.parse(storage.getItem('gmmk2.macros') || '[]'); } catch { /* new */ }
  return Array.from({ length: count }, (_, i) => ({ name: saved[i]?.name || '', steps: Array.isArray(saved[i]?.steps) ? saved[i].steps : [], loop: saved[i]?.loop || { mode: 'once', gap: 0 } }));
}
export const saveMacros = (macros, storage = globalThis.localStorage) => storage.setItem('gmmk2.macros', JSON.stringify(macros));

// How a macro runs on the keyboard (firmware v6+): once, repeat while the key is held, toggle (endless loop)
export const LOOP_MODES = ['once', 'hold', 'toggle'];
export const cfgToByte = (l) => Math.max(0, LOOP_MODES.indexOf(l && l.mode)) | (Math.max(0, Math.min(63, Math.round(((l && l.gap) || 0) / 50))) << 2);
export const byteToCfg = (b) => ({ mode: LOOP_MODES[b & 3] || 'once', gap: (b >> 2) * 50 });
