// Profile: Beleuchtung (+ optional Tastenbelegung) pro Programm. Reine Logik, ohne DOM.
export const newId = () => Math.random().toString(36).slice(2, 9);
export const normalizeExe = (s) => String(s || '').trim().toLowerCase().replace(/\.exe$/, '');

export const POPULAR_APPS = [
  { name: 'World of Warcraft', exes: ['wow', 'wowclassic', 'wow-64', 'wowt', 'wowb'] },
  { name: 'Diablo IV', exes: ['diablo iv'] },
  { name: 'Counter-Strike 2', exes: ['cs2'] },
  { name: 'Valorant', exes: ['valorant-win64-shipping'] },
  { name: 'League of Legends', exes: ['league of legends'] },
  { name: 'Dota 2', exes: ['dota2'] },
  { name: 'Fortnite', exes: ['fortniteclient-win64-shipping'] },
  { name: 'Elden Ring', exes: ['eldenring'] },
  { name: 'Minecraft (Java)', exes: ['javaw'] },
  { name: 'Visual Studio Code', exes: ['code'] },
  { name: 'Photoshop', exes: ['photoshop'] },
  { name: 'Premiere Pro', exes: ['premiere pro'] },
  { name: 'Chrome', exes: ['chrome'] },
  { name: 'Firefox', exes: ['firefox'] },
  { name: 'Spotify', exes: ['spotify'] },
  { name: 'Discord', exes: ['discord'] },
];

// Effekt-IDs: siehe config.js (5 Atmen, 12 Farbwechsel, 13 Regenbogen l–r, 27 Farbton-Welle, 33 Reaktiv …)
export const TEMPLATES = [
  { id: 'gaming', name: 'Gaming', desc: 'Warmes Gold, atmend', icon: 'flame', rgb: { effect: 5, brightness: 230, speed: 90, hue: 20, sat: 255 }, apps: ['wow', 'wowclassic'] },
  { id: 'reactbase', name: 'Reaktiv mit Basis', desc: 'Ruhiges Blau, Tasten blitzen orange auf', icon: 'zap', rgb: { effect: 45, brightness: 230, speed: 128, hue: 20, sat: 255, base: { on: true, h: 170, s: 255, v: 70 } }, apps: [] },
  { id: 'fps', name: 'Shooter', desc: 'Rot, reagiert auf Tasten', icon: 'zap', rgb: { effect: 34, brightness: 255, speed: 150, hue: 0, sat: 255 }, apps: ['cs2', 'valorant-win64-shipping'] },
  { id: 'focus', name: 'Fokus', desc: 'Ruhiges, kühles Weiß', icon: 'briefcase', rgb: { effect: 1, brightness: 170, speed: 128, hue: 140, sat: 40 }, apps: ['code'] },
  { id: 'creative', name: 'Kreativ', desc: 'Sanfte Farbwelle', icon: 'palette', rgb: { effect: 27, brightness: 200, speed: 70, hue: 170, sat: 220 }, apps: ['photoshop', 'premiere pro'] },
  { id: 'night', name: 'Nacht', desc: 'Dunkel & gedimmt', icon: 'moon', rgb: { effect: 1, brightness: 45, speed: 128, hue: 170, sat: 255 }, apps: [] },
  { id: 'rainbow', name: 'Regenbogen', desc: 'Klassischer Farbwechsel', icon: 'sparkles', rgb: { effect: 13, brightness: 220, speed: 110, hue: 0, sat: 255 }, apps: [] },
];

export const ACCENTS = [195, 265, 330, 12, 38, 140, 170, 230]; // Farbtöne in Grad für die Profilfarbe

export function makeProfile(partial = {}) {
  return { id: newId(), name: 'Neues Profil', accent: 195, icon: 'zap', apps: [], rgb: null, keymap: null, ...partial };
}
export function makeDefault(rgb = null) {
  return { id: 'default', name: 'Standard', accent: 195, icon: 'layout-dashboard', apps: [], rgb, keymap: null, isDefault: true };
}

/** Findet das Profil, das zum Programm (Prozessname) passt. Standardprofil zählt nie als Treffer. */
export function matchProfile(profiles, exe) {
  const e = normalizeExe(exe); if (!e) return null;
  return profiles.find((p) => !p.isDefault && p.apps.some((a) => normalizeExe(a) === e)) || null;
}
/** Fenster, die beim Wechsel ignoriert werden (Desktop, Taskleiste, die App selbst). */
const IGNORED = new Set(['explorer', 'searchhost', 'shellexperiencehost', 'startmenuexperiencehost', 'applicationframehost', 'textinputhost', 'lockapp', 'pxkeys', 'gmmk2 studio', 'electron', 'taskmgr', '']);
export const isIgnoredApp = (exe) => IGNORED.has(normalizeExe(exe));

export function loadProfiles(storage = globalThis.localStorage) {
  try { const v = JSON.parse(storage.getItem('gmmk2.profiles') || 'null'); if (Array.isArray(v) && v.some((p) => p.isDefault)) return v; } catch { /* neu anlegen */ }
  return [makeDefault()];
}
export const saveProfiles = (list, storage = globalThis.localStorage) => storage.setItem('gmmk2.profiles', JSON.stringify(list));
