import { KEYCODE_TABLE } from './keycodes-data.js';
import { LAYER_COUNT } from './config.js';
import { t } from './i18n.js';

const BY_CODE = new Map(KEYCODE_TABLE.map(([code, name, label, group]) => [code, { code, name, label, group }]));
export const byCode = (c) => BY_CODE.get(c);

// Short labels for the keycaps (English; locale files can translate them under 'key:<label>')
const capT = (label) => { const k = 'key:' + label, v = t(k); return v === k ? label : v; };
const SHORT = {
  KC_ESC: 'Esc', KC_BSPC: '⌫', KC_TAB: 'Tab', KC_CAPS: 'Caps', KC_ENT: 'Enter', KC_SPC: '', KC_LSFT: 'Shift', KC_RSFT: 'Shift',
  KC_LCTL: 'Ctrl', KC_RCTL: 'Ctrl', KC_LALT: 'Alt', KC_RALT: 'Alt Gr', KC_LGUI: 'Win', KC_RGUI: 'Win', KC_APP: 'Menu',
  KC_PSCR: 'PrtSc', KC_SCRL: 'ScrLk', KC_PAUS: 'Pause', KC_INS: 'Ins', KC_DEL: 'Del', KC_HOME: 'Home', KC_END: 'End',
  KC_PGUP: 'PgUp', KC_PGDN: 'PgDn', KC_UP: '↑', KC_DOWN: '↓', KC_LEFT: '←', KC_RGHT: '→', KC_NUM: 'Num', KC_PENT: 'Enter',
  KC_PSLS: '/', KC_PAST: '*', KC_PMNS: '−', KC_PPLS: '+', KC_PDOT: '.', KC_MUTE: 'Mute', KC_VOLU: 'Vol +', KC_VOLD: 'Vol −',
  KC_MNXT: '⏭', KC_MPRV: '⏮', KC_MPLY: '⏯', KC_MSTP: '⏹', KC_MYCM: 'PC', KC_WHOM: 'Web', KC_CALC: 'Calc', KC_MSEL: 'Media',
  KC_MRWD: '⏪', KC_MFFD: '⏩', KC_MAIL: 'Mail', KC_WSCH: 'Search', QK_GESC: 'Esc `', QK_BOOT: 'Boot', QK_RBT: 'Reboot', EE_CLR: 'EE Clr',
  RM_ON: 'RGB on', RM_OFF: 'RGB off', RM_TOGG: 'RGB ⏻', RM_NEXT: 'FX ▶', RM_PREV: 'FX ◀', RM_HUEU: 'Hue +', RM_HUED: 'Hue −',
  RM_SATU: 'Sat +', RM_SATD: 'Sat −', RM_VALU: 'Bright +', RM_VALD: 'Bright −', RM_SPDU: 'Speed +', RM_SPDD: 'Speed −',
  KC_NUBS: '<', KC_NUHS: '#',
};
// German ISO labelling (display only – the keycode stays the QMK/US code)
const DE = {
  KC_Y: 'Z', KC_Z: 'Y', KC_GRV: '^', KC_MINS: 'ß', KC_EQL: '´', KC_LBRC: 'ü', KC_RBRC: '+', KC_BSLS: '#', KC_NUHS: '#',
  KC_SCLN: 'ö', KC_QUOT: 'ä', KC_COMM: ',', KC_DOT: '.', KC_SLSH: '-', KC_NUBS: '<',
};

let germanLabels = false;
export const setGerman = (on) => { germanLabels = on; };

const MOD_NAMES = [[capT('Ctrl'), 0x01], ['Shift', 0x02], ['Alt', 0x04], ['Win', 0x08]];
export function modsText(m) {
  const right = (m & 0x10) !== 0;
  const parts = MOD_NAMES.filter(([, b]) => m & b).map(([n]) => n);
  return (right ? 'R·' : '') + parts.join('+');
}
export const layerKinds = { TO: 0x5200, MO: 0x5220, DF: 0x5240, TG: 0x5260, OSL: 0x5280, TT: 0x52c0 };
export const layerKindNames = { TO: t('Switch layer'), MO: t('Hold layer'), TG: t('Toggle layer'), TT: t('Hold / toggle'), DF: t('Default layer'), OSL: t('One-shot layer') };

/** Describes a 16-bit keycode: { cap, title, kind } */
export function describe(code) {
  if (code >= 0x7e40 && code < 0x7e50) return { cap: 'PX' + (code - 0x7e40 + 1), title: t('PXKeys action {n} (set in the app under “Actions”)', { n: code - 0x7e40 + 1 }), kind: 'action' };
  if (code === 0) return { cap: '', title: t('No function'), kind: 'none' };
  if (code === 1) return { cap: '▽', title: t('Transparent (key of the layer below)'), kind: 'trans' };
  const basic = BY_CODE.get(code);
  if (basic && code < 0x100 || basic && code >= 0x7840) {
    const n = basic.name;
    const cap = (germanLabels && DE[n]) || (n in SHORT ? capT(SHORT[n]) : '') || (basic.label.length <= 4 ? basic.label : basic.label.replace(/^(Keypad|Mouse) /, ''));
    return { cap, title: `${basic.label} (${n})`, kind: basic.group };
  }
  if (code >= 0x0100 && code < 0x2000) {
    const m = (code >> 8) & 0x1f, inner = describe(code & 0xff);
    return { cap: `${modsText(m)}+${inner.cap}`, title: `${modsText(m)} + ${inner.title}`, kind: 'combo' };
  }
  if (code >= 0x2000 && code < 0x4000) {
    const m = (code >> 8) & 0x1f, inner = describe(code & 0xff);
    return { cap: `${inner.cap}·${modsText(m)}`, title: t('Tap: {a} – Hold: {b}', { a: inner.title, b: modsText(m) }), kind: 'combo' };
  }
  if (code >= 0x4000 && code < 0x5000) {
    const l = (code >> 8) & 0xf, inner = describe(code & 0xff);
    return { cap: `${inner.cap}·L${l}`, title: t('Tap: {a} – Hold: Layer {b}', { a: inner.title, b: l }), kind: 'layer' };
  }
  for (const [k, base] of Object.entries(layerKinds)) {
    if (code >= base && code < base + 0x20 && (code & 0x1f) < 16) {
      const l = code & 0x1f;
      return { cap: `${k} ${l}`, title: t('{kind}: Layer {n}', { kind: layerKindNames[k], n: l }), kind: 'layer' };
    }
  }
  if (code >= 0x7700 && code < 0x7780) return { cap: `M${code - 0x7700}`, title: t('Macro {n}', { n: code - 0x7700 }), kind: 'macro' };
  const known = BY_CODE.get(code);
  if (known) return { cap: (known.name in SHORT ? capT(SHORT[known.name]) : '') || known.label, title: `${known.label} (${known.name})`, kind: known.group };
  return { cap: '0x' + code.toString(16).toUpperCase().padStart(4, '0'), title: t('Unknown keycode'), kind: 'unknown' };
}

const range = (a, b) => KEYCODE_TABLE.filter(([c]) => c >= a && c <= b).map(([c]) => c);
const inGroup = (g) => KEYCODE_TABLE.filter((r) => r[3] === g).map((r) => r[0]);
const layersList = [];
for (let l = 0; l < LAYER_COUNT; l++) for (const k of ['MO', 'TG', 'TO', 'TT', 'OSL', 'DF']) layersList.push(layerKinds[k] + l);

/** Categories for the picker */
export const CATEGORIES = [
  { id: 'letters', name: t('Letters'), codes: range(0x04, 0x1d) },
  { id: 'numbers', name: t('Numbers & symbols'), codes: [...range(0x1e, 0x27), 0x2d, 0x2e, 0x2f, 0x30, 0x31, 0x32, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38, 0x64] },
  { id: 'edit', name: t('Editing & navigation'), codes: [0x29, 0x2b, 0x2a, 0x28, 0x2c, 0x39, 0x49, 0x4c, 0x4a, 0x4d, 0x4b, 0x4e, 0x4f, 0x50, 0x51, 0x52, 0x46, 0x47, 0x48, 0x65] },
  { id: 'fkeys', name: t('F keys'), codes: [...range(0x3a, 0x45), ...range(0x68, 0x73)] },
  { id: 'numpad', name: t('Numpad'), codes: range(0x53, 0x63) },
  { id: 'mods', name: t('Modifiers'), codes: range(0xe0, 0xe7) },
  { id: 'media', name: t('Media'), codes: inGroup('media') },
  { id: 'mouse', name: t('Mouse'), codes: inGroup('mouse') },
  { id: 'rgb', name: t('Lighting'), codes: inGroup('rgb_matrix') },
  { id: 'layers', name: t('Layers'), codes: layersList },
  { id: 'actions', name: t('PXKeys actions'), codes: Array.from({ length: 16 }, (_, n) => 0x7e40 + n) },
  { id: 'macros', name: t('Macros'), codes: Array.from({ length: 16 }, (_, n) => 0x7700 + n) },
  { id: 'system', name: t('System'), codes: [0, 1, ...inGroup('system'), 0x7c00, 0x7c01, 0x7c03, 0x7c16] },
];

/** Safety net: dangerous codes need a confirmation */
export const isRisky = (c) => c === 0x7c00 || c === 0x7c03;

/** Browser key code → QMK keycode (for “Record key”) */
export const EVENT_CODES = (() => {
  const m = {};
  'abcdefghijklmnopqrstuvwxyz'.split('').forEach((ch, i) => { m['Key' + ch.toUpperCase()] = 4 + i; });
  for (let i = 1; i <= 9; i++) m['Digit' + i] = 29 + i; m.Digit0 = 39;
  Object.assign(m, { Enter: 40, Escape: 41, Backspace: 42, Tab: 43, Space: 44, Minus: 45, Equal: 46, BracketLeft: 47, BracketRight: 48,
    Backslash: 50, Semicolon: 51, Quote: 52, Backquote: 53, Comma: 54, Period: 55, Slash: 56, CapsLock: 57, PrintScreen: 70, ScrollLock: 71,
    Pause: 72, Insert: 73, Home: 74, PageUp: 75, Delete: 76, End: 77, PageDown: 78, ArrowRight: 79, ArrowLeft: 80, ArrowDown: 81, ArrowUp: 82,
    NumLock: 83, NumpadDivide: 84, NumpadMultiply: 85, NumpadSubtract: 86, NumpadAdd: 87, NumpadEnter: 88, Numpad0: 98, NumpadDecimal: 99,
    IntlBackslash: 100, ContextMenu: 101, ControlLeft: 224, ShiftLeft: 225, AltLeft: 226, MetaLeft: 227, ControlRight: 228, ShiftRight: 229,
    AltRight: 230, MetaRight: 231 });
  for (let i = 1; i <= 12; i++) m['F' + i] = 57 + i;
  for (let i = 1; i <= 9; i++) m['Numpad' + i] = 88 + i;
  return m;
})();

// Extra English search terms (QMK labels alone are terse); locale files can add their own under 'kw:<QMK name>'
const KEYWORDS = {
  KC_VOLU: 'volume louder sound', KC_VOLD: 'volume quieter sound', KC_MUTE: 'mute silence sound', KC_MPLY: 'play pause music playback',
  KC_MNXT: 'next track music skip', KC_MPRV: 'previous track music back', KC_MSTP: 'stop music', KC_CALC: 'calculator',
  KC_WHOM: 'home browser', KC_MAIL: 'email mail', KC_MYCM: 'my computer explorer', KC_WSCH: 'search find', KC_WBAK: 'back browser',
  KC_WFWD: 'forward browser', KC_WREF: 'refresh reload browser', KC_BRIU: 'brightness brighter screen', KC_BRID: 'brightness dimmer screen',
  KC_PSCR: 'print screen screenshot', KC_DEL: 'delete', KC_INS: 'insert', KC_ESC: 'escape cancel', KC_BSPC: 'backspace delete',
  KC_SPC: 'space bar', KC_ENT: 'enter return', KC_LSFT: 'shift', KC_RSFT: 'shift', KC_CAPS: 'caps lock capital',
  KC_LCTL: 'ctrl control', KC_RCTL: 'ctrl control', KC_RALT: 'alt gr altgr', KC_LGUI: 'windows start super', KC_RGUI: 'windows start super', KC_PGUP: 'page up',
  KC_PGDN: 'page down', KC_HOME: 'home start', KC_END: 'end', KC_SCRL: 'scroll lock', KC_PAUS: 'pause break', KC_NUM: 'num lock numpad',
  KC_PWR: 'power shutdown', KC_SLEP: 'sleep standby', KC_WAKE: 'wake', KC_MS_U: 'mouse up', KC_APP: 'context menu',
  QK_BOOT: 'bootloader flash firmware', QK_RBT: 'reboot restart', EE_CLR: 'eeprom clear reset', QK_GESC: 'escape grave tilde',
  RM_ON: 'light lighting on', RM_OFF: 'light lighting off', RM_TOGG: 'light lighting toggle on off', RM_NEXT: 'light effect next', RM_PREV: 'light effect previous',
  RM_HUEU: 'light color hue', RM_HUED: 'light color hue', RM_SATU: 'light saturation', RM_SATD: 'light saturation', RM_VALU: 'light brighter brightness', RM_VALD: 'light dimmer brightness',
  RM_SPDU: 'light faster speed', RM_SPDD: 'light slower speed',
};
const localKeywords = (n) => { const k = 'kw:' + n, v = t(k); return v === k ? '' : v; };
export function searchText(code) {
  const d = describe(code), n = BY_CODE.get(code)?.name;
  const kind = d.kind === 'layer' ? ' layer' : d.kind === 'mouse' ? ' mouse' : '';
  return `${d.title} ${d.cap} ${(n && KEYWORDS[n]) || ''} ${(n && localKeywords(n)) || ''}${kind}`.toLowerCase();
}
