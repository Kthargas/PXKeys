import { t } from './i18n.js';

// Must match the firmware (firmware/keymaps/studio/config.h)
export const LAYER_COUNT = 3;
export const VID = 0x320f;
export const VIA_USAGE_PAGE = 0xff60;
export const VIA_USAGE = 0x61;

// Order = effect IDs of the firmware (0 = off). Corresponds to rgb_matrix.animations
// in keyboards/gmmk/gmmk2/p96/info.json of QMK. If that list changes, adjust it here.
export const RGB_EFFECTS = [
  [t('Off'), 'static'], [t('Solid color'), 'static'], [t('Alpha / modifier'), 'static'], [t('Gradient top–bottom'), 'static'],
  [t('Gradient left–right'), 'static'], [t('Breathing'), 'wave'], [t('Band (saturation)'), 'wave'], [t('Band (brightness)'), 'wave'],
  [t('Band pinwheel (sat.)'), 'wave'], [t('Band pinwheel (bright.)'), 'wave'], [t('Band spiral (sat.)'), 'wave'],
  [t('Band spiral (bright.)'), 'wave'], [t('Color cycle (all)'), 'rainbow'], [t('Rainbow left–right'), 'rainbow'],
  [t('Rainbow top–bottom'), 'rainbow'], [t('Rainbow chevron'), 'rainbow'], [t('Rainbow outside–in'), 'rainbow'],
  [t('Rainbow outside–in (dual)'), 'rainbow'], [t('Rainbow pinwheel'), 'rainbow'], [t('Rainbow spiral'), 'rainbow'],
  [t('Dual beacon'), 'rainbow'], [t('Rainbow beacon'), 'rainbow'], [t('Rainbow pinwheels'), 'rainbow'],
  [t('Raindrops'), 'ambient'], [t('Jellybean raindrops'), 'ambient'], [t('Hue breathing'), 'ambient'],
  [t('Hue pendulum'), 'ambient'], [t('Hue wave'), 'ambient'], [t('Pixel rain'), 'ambient'],
  [t('Pixel flow'), 'ambient'], [t('Pixel fractal'), 'ambient'], [t('Typing heatmap'), 'reactive'],
  [t('Digital rain'), 'reactive'], [t('Reactive (simple)'), 'reactive'], [t('Reactive'), 'reactive'],
  [t('Reactive wide'), 'reactive'], [t('Reactive wide (multi)'), 'reactive'], [t('Reactive cross'), 'reactive'],
  [t('Reactive cross (multi)'), 'reactive'], [t('Reactive nexus'), 'reactive'], [t('Reactive nexus (multi)'), 'reactive'],
  [t('Splash'), 'reactive'], [t('Splash (multi)'), 'reactive'], [t('Solid splash'), 'reactive'],
  [t('Solid splash (multi)'), 'reactive'],
  [t('Base + key press'), 'base'], [t('Base + wave'), 'base'], [t('Base + afterglow'), 'base'],
  [t('Base + splash (multi)'), 'base'], [t('Base + wide (multi)'), 'base'], [t('Base + cross (multi)'), 'base'], [t('Base + diamond (multi)'), 'base'],
  [t('Base + heatmap'), 'base'], [t('Base + rainbow splash'), 'base'], [t('Base + sparks'), 'base'], [t('Base + scanner'), 'base'], [t('Base + breathing'), 'base'],
  [t('Custom colors'), 'custom'], [t('Custom colors + key press'), 'custom'],
];
export const EFFECT_GROUPS = { static: t('Static'), wave: t('Waves & bands'), rainbow: t('Rainbow'), ambient: t('Ambient'), reactive: t('Reactive'), base: t('Reactive + base light'), custom: t('Custom colors per key') };

// Custom firmware effects (firmware v4+) with a freely selectable base light: from this ID on
export const BASE_EFFECT_FIRST = 45;
export const DEFAULT_BASE = { on: false, h: 170, s: 255, v: 90 };

/** From which firmware version an effect is available: 0 = always, 4 = base effects (45–47), 5 = new base effects (48+), 7 = custom colors (57, 58). */
export const effectMinFw = (id) => (id >= 57 ? 7 : id >= 48 ? 5 : id >= BASE_EFFECT_FIRST ? 4 : 0);
