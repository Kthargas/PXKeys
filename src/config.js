// Muss zur Firmware passen (firmware/keymaps/studio/config.h)
export const LAYER_COUNT = 3;
export const VID = 0x320f;
export const VIA_USAGE_PAGE = 0xff60;
export const VIA_USAGE = 0x61;

// Reihenfolge = Effekt-IDs der Firmware (0 = aus). Entspricht rgb_matrix.animations
// in keyboards/gmmk/gmmk2/p96/info.json von QMK. Ändert sich die Liste, hier anpassen.
export const RGB_EFFECTS = [
  ['Aus', 'static'], ['Einfarbig', 'static'], ['Alpha / Modifier', 'static'], ['Verlauf oben–unten', 'static'],
  ['Verlauf links–rechts', 'static'], ['Atmen', 'wave'], ['Band (Sättigung)', 'wave'], ['Band (Helligkeit)', 'wave'],
  ['Band Windrad (Sätt.)', 'wave'], ['Band Windrad (Hell.)', 'wave'], ['Band Spirale (Sätt.)', 'wave'],
  ['Band Spirale (Hell.)', 'wave'], ['Farbwechsel (alle)', 'rainbow'], ['Regenbogen links–rechts', 'rainbow'],
  ['Regenbogen oben–unten', 'rainbow'], ['Regenbogen-Chevron', 'rainbow'], ['Regenbogen außen–innen', 'rainbow'],
  ['Regenbogen außen–innen (dual)', 'rainbow'], ['Regenbogen-Windrad', 'rainbow'], ['Regenbogen-Spirale', 'rainbow'],
  ['Dual-Beacon', 'rainbow'], ['Regenbogen-Beacon', 'rainbow'], ['Regenbogen-Windräder', 'rainbow'],
  ['Regentropfen', 'ambient'], ['Jellybean-Tropfen', 'ambient'], ['Farbton atmen', 'ambient'],
  ['Farbton-Pendel', 'ambient'], ['Farbton-Welle', 'ambient'], ['Pixelregen', 'ambient'],
  ['Pixelfluss', 'ambient'], ['Pixel-Fraktal', 'ambient'], ['Tipp-Heatmap', 'reactive'],
  ['Digitaler Regen', 'reactive'], ['Reaktiv (einfach)', 'reactive'], ['Reaktiv', 'reactive'],
  ['Reaktiv breit', 'reactive'], ['Reaktiv breit (multi)', 'reactive'], ['Reaktiv Kreuz', 'reactive'],
  ['Reaktiv Kreuz (multi)', 'reactive'], ['Reaktiv Nexus', 'reactive'], ['Reaktiv Nexus (multi)', 'reactive'],
  ['Splash', 'reactive'], ['Splash (multi)', 'reactive'], ['Einfarbiger Splash', 'reactive'],
  ['Einfarbiger Splash (multi)', 'reactive'],
  ['Basis + Tastendruck', 'base'], ['Basis + Welle', 'base'], ['Basis + Nachleuchten', 'base'],
  ['Basis + Splash (multi)', 'base'], ['Basis + Breit (multi)', 'base'], ['Basis + Kreuz (multi)', 'base'], ['Basis + Raute (multi)', 'base'],
  ['Basis + Heatmap', 'base'], ['Basis + Regenbogen-Splash', 'base'], ['Basis + Funken', 'base'], ['Basis + Scanner', 'base'], ['Basis + Atmen', 'base'],
  ['Eigene Farben', 'custom'], ['Eigene Farben + Tastendruck', 'custom'],
];
export const EFFECT_GROUPS = { static: 'Statisch', wave: 'Wellen & Bänder', rainbow: 'Regenbogen', ambient: 'Ambient', reactive: 'Reaktiv', base: 'Reaktiv + Basislicht', custom: 'Eigene Farben pro Taste' };

// Eigene Firmware-Effekte (ab Firmware v4) mit frei wählbarem Basislicht: ab dieser ID
export const BASE_EFFECT_FIRST = 45;
export const DEFAULT_BASE = { on: false, h: 170, s: 255, v: 90 };

/** Ab welcher Firmware-Version ein Effekt verfügbar ist: 0 = immer, 4 = Basis-Effekte (45–47), 5 = neue Basis-Effekte (ab 48), 7 = Eigene Farben (57, 58). */
export const effectMinFw = (id) => (id >= 57 ? 7 : id >= 48 ? 5 : id >= BASE_EFFECT_FIRST ? 4 : 0);
