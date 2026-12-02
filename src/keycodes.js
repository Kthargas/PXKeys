import { KEYCODE_TABLE } from './keycodes-data.js';
import { LAYER_COUNT } from './config.js';

const BY_CODE = new Map(KEYCODE_TABLE.map(([code, name, label, group]) => [code, { code, name, label, group }]));
export const byCode = (c) => BY_CODE.get(c);

// Kurzbeschriftungen für die Tastenkappen
const SHORT = {
  KC_ESC: 'Esc', KC_BSPC: '⌫', KC_TAB: 'Tab', KC_CAPS: 'Caps', KC_ENT: 'Enter', KC_SPC: '', KC_LSFT: 'Shift', KC_RSFT: 'Shift',
  KC_LCTL: 'Strg', KC_RCTL: 'Strg', KC_LALT: 'Alt', KC_RALT: 'Alt Gr', KC_LGUI: 'Win', KC_RGUI: 'Win', KC_APP: 'Menü',
  KC_PSCR: 'Druck', KC_SCRL: 'Rollen', KC_PAUS: 'Pause', KC_INS: 'Einfg', KC_DEL: 'Entf', KC_HOME: 'Pos1', KC_END: 'Ende',
  KC_PGUP: 'Bild ↑', KC_PGDN: 'Bild ↓', KC_UP: '↑', KC_DOWN: '↓', KC_LEFT: '←', KC_RGHT: '→', KC_NUM: 'Num', KC_PENT: 'Enter',
  KC_PSLS: '/', KC_PAST: '*', KC_PMNS: '−', KC_PPLS: '+', KC_PDOT: ',', KC_MUTE: 'Mute', KC_VOLU: 'Vol +', KC_VOLD: 'Vol −',
  KC_MNXT: '⏭', KC_MPRV: '⏮', KC_MPLY: '⏯', KC_MSTP: '⏹', KC_MYCM: 'PC', KC_WHOM: 'Web', KC_CALC: 'Rechner', KC_MSEL: 'Medien',
  KC_MRWD: '⏪', KC_MFFD: '⏩', KC_MAIL: 'Mail', KC_WSCH: 'Suche', QK_GESC: 'Esc `', QK_BOOT: 'Boot', QK_RBT: 'Reboot', EE_CLR: 'EE Clr',
  RM_ON: 'RGB an', RM_OFF: 'RGB aus', RM_TOGG: 'RGB ⏻', RM_NEXT: 'FX ▶', RM_PREV: 'FX ◀', RM_HUEU: 'Hue +', RM_HUED: 'Hue −',
  RM_SATU: 'Sat +', RM_SATD: 'Sat −', RM_VALU: 'Hell +', RM_VALD: 'Hell −', RM_SPDU: 'Tempo +', RM_SPDD: 'Tempo −',
  KC_NUBS: '<', KC_NUHS: '#',
};
// Deutsche ISO-Beschriftung (Anzeige – der Keycode bleibt der QMK/US-Code)
const DE = {
  KC_Y: 'Z', KC_Z: 'Y', KC_GRV: '^', KC_MINS: 'ß', KC_EQL: '´', KC_LBRC: 'ü', KC_RBRC: '+', KC_BSLS: '#', KC_NUHS: '#',
  KC_SCLN: 'ö', KC_QUOT: 'ä', KC_COMM: ',', KC_DOT: '.', KC_SLSH: '-', KC_NUBS: '<',
};

let germanLabels = true;
export const setGerman = (on) => { germanLabels = on; };

const MOD_NAMES = [['Strg', 0x01], ['Shift', 0x02], ['Alt', 0x04], ['Win', 0x08]];
export function modsText(m) {
  const right = (m & 0x10) !== 0;
  const parts = MOD_NAMES.filter(([, b]) => m & b).map(([n]) => n);
  return (right ? 'R·' : '') + parts.join('+');
}
export const layerKinds = { TO: 0x5200, MO: 0x5220, DF: 0x5240, TG: 0x5260, OSL: 0x5280, TT: 0x52c0 };
export const layerKindNames = { TO: 'Layer wechseln', MO: 'Layer halten', TG: 'Layer umschalten', TT: 'Halten / Umschalten', DF: 'Standard-Layer', OSL: 'Einmal-Layer' };

/** Beschreibt einen 16-Bit-Keycode: { cap, title, kind } */
export function describe(code) {
  if (code >= 0x7e40 && code < 0x7e50) return { cap: 'PX' + (code - 0x7e40 + 1), title: `PXKeys-Aktion ${code - 0x7e40 + 1} (wird in der App unter „Aktionen“ festgelegt)`, kind: 'action' };
  if (code === 0) return { cap: '', title: 'Keine Funktion', kind: 'none' };
  if (code === 1) return { cap: '▽', title: 'Durchlässig (Taste der Ebene darunter)', kind: 'trans' };
  const basic = BY_CODE.get(code);
  if (basic && code < 0x100 || basic && code >= 0x7840) {
    const n = basic.name;
    const cap = (germanLabels && DE[n]) || SHORT[n] || (basic.label.length <= 4 ? basic.label : basic.label.replace(/^(Keypad|Mouse) /, ''));
    return { cap, title: `${basic.label} (${n})`, kind: basic.group };
  }
  if (code >= 0x0100 && code < 0x2000) {
    const m = (code >> 8) & 0x1f, inner = describe(code & 0xff);
    return { cap: `${modsText(m)}+${inner.cap}`, title: `${modsText(m)} + ${inner.title}`, kind: 'combo' };
  }
  if (code >= 0x2000 && code < 0x4000) {
    const m = (code >> 8) & 0x1f, inner = describe(code & 0xff);
    return { cap: `${inner.cap}·${modsText(m)}`, title: `Tippen: ${inner.title} – Halten: ${modsText(m)}`, kind: 'combo' };
  }
  if (code >= 0x4000 && code < 0x5000) {
    const l = (code >> 8) & 0xf, inner = describe(code & 0xff);
    return { cap: `${inner.cap}·L${l}`, title: `Tippen: ${inner.title} – Halten: Layer ${l}`, kind: 'layer' };
  }
  for (const [k, base] of Object.entries(layerKinds)) {
    if (code >= base && code < base + 0x20 && (code & 0x1f) < 16) {
      const l = code & 0x1f;
      return { cap: `${k} ${l}`, title: `${layerKindNames[k]}: Layer ${l}`, kind: 'layer' };
    }
  }
  if (code >= 0x7700 && code < 0x7780) return { cap: `M${code - 0x7700}`, title: `Makro ${code - 0x7700}`, kind: 'macro' };
  const known = BY_CODE.get(code);
  if (known) return { cap: SHORT[known.name] || known.label, title: `${known.label} (${known.name})`, kind: known.group };
  return { cap: '0x' + code.toString(16).toUpperCase().padStart(4, '0'), title: 'Unbekannter Keycode', kind: 'unknown' };
}

const range = (a, b) => KEYCODE_TABLE.filter(([c]) => c >= a && c <= b).map(([c]) => c);
const inGroup = (g) => KEYCODE_TABLE.filter((r) => r[3] === g).map((r) => r[0]);
const layersList = [];
for (let l = 0; l < LAYER_COUNT; l++) for (const k of ['MO', 'TG', 'TO', 'TT', 'OSL', 'DF']) layersList.push(layerKinds[k] + l);

/** Kategorien für den Auswahldialog */
export const CATEGORIES = [
  { id: 'letters', name: 'Buchstaben', codes: range(0x04, 0x1d) },
  { id: 'numbers', name: 'Zahlen & Zeichen', codes: [...range(0x1e, 0x27), 0x2d, 0x2e, 0x2f, 0x30, 0x31, 0x32, 0x33, 0x34, 0x35, 0x36, 0x37, 0x38, 0x64] },
  { id: 'edit', name: 'Bearbeiten & Navigation', codes: [0x29, 0x2b, 0x2a, 0x28, 0x2c, 0x39, 0x49, 0x4c, 0x4a, 0x4d, 0x4b, 0x4e, 0x4f, 0x50, 0x51, 0x52, 0x46, 0x47, 0x48, 0x65] },
  { id: 'fkeys', name: 'F-Tasten', codes: [...range(0x3a, 0x45), ...range(0x68, 0x73)] },
  { id: 'numpad', name: 'Ziffernblock', codes: range(0x53, 0x63) },
  { id: 'mods', name: 'Modifier', codes: range(0xe0, 0xe7) },
  { id: 'media', name: 'Medien', codes: inGroup('media') },
  { id: 'mouse', name: 'Maus', codes: inGroup('mouse') },
  { id: 'rgb', name: 'Beleuchtung', codes: inGroup('rgb_matrix') },
  { id: 'layers', name: 'Layer', codes: layersList },
  { id: 'actions', name: 'PXKeys-Aktionen', codes: Array.from({ length: 16 }, (_, n) => 0x7e40 + n) },
  { id: 'macros', name: 'Makros', codes: Array.from({ length: 16 }, (_, n) => 0x7700 + n) },
  { id: 'system', name: 'System', codes: [0, 1, ...inGroup('system'), 0x7c00, 0x7c01, 0x7c03, 0x7c16] },
];

/** Sicherheitsnetz: gefährliche Codes brauchen eine Bestätigung */
export const isRisky = (c) => c === 0x7c00 || c === 0x7c03;

/** Browser-Tastencode → QMK-Keycode (für „Taste aufnehmen“) */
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

// Deutsche Suchbegriffe (QMK-Namen sind englisch)
const DE_KEYWORDS = {
  KC_VOLU: 'lautstärke lauter ton', KC_VOLD: 'lautstärke leiser ton', KC_MUTE: 'stumm ton aus', KC_MPLY: 'wiedergabe abspielen pause musik',
  KC_MNXT: 'nächster titel weiter musik', KC_MPRV: 'vorheriger titel zurück musik', KC_MSTP: 'stopp musik', KC_CALC: 'taschenrechner rechner',
  KC_WHOM: 'startseite browser', KC_MAIL: 'e-mail post', KC_MYCM: 'arbeitsplatz explorer computer', KC_WSCH: 'suchen suche', KC_WBAK: 'zurück browser',
  KC_WFWD: 'vor browser', KC_WREF: 'aktualisieren neu laden browser', KC_BRIU: 'helligkeit heller bildschirm', KC_BRID: 'helligkeit dunkler bildschirm',
  KC_PSCR: 'druck screenshot bildschirmfoto', KC_DEL: 'entf löschen', KC_INS: 'einfügen einfg', KC_ESC: 'escape abbrechen', KC_BSPC: 'rücktaste löschen',
  KC_SPC: 'leertaste leerzeichen', KC_ENT: 'eingabe enter return', KC_LSFT: 'umschalt shift', KC_RSFT: 'umschalt shift', KC_CAPS: 'feststelltaste großbuchstaben',
  KC_LCTL: 'strg control', KC_RCTL: 'strg control', KC_RALT: 'alt gr', KC_LGUI: 'windows start', KC_RGUI: 'windows start', KC_PGUP: 'bild auf seite',
  KC_PGDN: 'bild ab seite', KC_HOME: 'pos1 anfang', KC_END: 'ende', KC_SCRL: 'rollen', KC_PAUS: 'pause untbr', KC_NUM: 'num numlock ziffernblock',
  KC_PWR: 'ausschalten herunterfahren', KC_SLEP: 'standby energiesparen', KC_WAKE: 'aufwecken', KC_MS_U: 'maus hoch', KC_APP: 'kontextmenü',
  QK_BOOT: 'bootloader flash firmware', QK_RBT: 'neustart', EE_CLR: 'eeprom löschen zurücksetzen', QK_GESC: 'escape grave tilde',
  RM_ON: 'licht beleuchtung an', RM_OFF: 'licht beleuchtung aus', RM_TOGG: 'licht beleuchtung ein aus umschalten', RM_NEXT: 'licht effekt nächster', RM_PREV: 'licht effekt vorheriger',
  RM_HUEU: 'licht farbe farbton', RM_HUED: 'licht farbe farbton', RM_SATU: 'licht sättigung', RM_SATD: 'licht sättigung', RM_VALU: 'licht heller helligkeit', RM_VALD: 'licht dunkler helligkeit',
  RM_SPDU: 'licht schneller geschwindigkeit tempo', RM_SPDD: 'licht langsamer geschwindigkeit tempo',
};
export function searchText(code) {
  const d = describe(code), n = BY_CODE.get(code)?.name;
  const kind = d.kind === 'layer' ? ' ebene layer' : d.kind === 'mouse' ? ' maus' : '';
  return `${d.title} ${d.cap} ${(n && DE_KEYWORDS[n]) || ''}${kind}`.toLowerCase();
}
