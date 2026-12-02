// Profiles: lighting (+ optional key layout) per program. Pure logic, no DOM.
import { t } from './i18n.js';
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

// Effect IDs: see config.js (5 breathing, 12 color cycle, 13 rainbow l–r, 27 hue wave, 33 reactive …)
export const TEMPLATES = [
  { id: 'gaming', name: t('Gaming'), desc: t('Warm gold, breathing'), icon: 'flame', rgb: { effect: 5, brightness: 230, speed: 90, hue: 20, sat: 255 }, apps: ['wow', 'wowclassic'] },
  { id: 'reactbase', name: t('Reactive with base'), desc: t('Calm blue, keys flash orange'), icon: 'zap', rgb: { effect: 45, brightness: 230, speed: 128, hue: 20, sat: 255, base: { on: true, h: 170, s: 255, v: 70 } }, apps: [] },
  { id: 'fps', name: t('Shooter'), desc: t('Red, reacts to keys'), icon: 'zap', rgb: { effect: 34, brightness: 255, speed: 150, hue: 0, sat: 255 }, apps: ['cs2', 'valorant-win64-shipping'] },
  { id: 'focus', name: t('Focus'), desc: t('Calm, cool white'), icon: 'briefcase', rgb: { effect: 1, brightness: 170, speed: 128, hue: 140, sat: 40 }, apps: ['code'] },
  { id: 'creative', name: t('Creative'), desc: t('Gentle color wave'), icon: 'palette', rgb: { effect: 27, brightness: 200, speed: 70, hue: 170, sat: 220 }, apps: ['photoshop', 'premiere pro'] },
  { id: 'night', name: t('Night'), desc: t('Dark & dimmed'), icon: 'moon', rgb: { effect: 1, brightness: 45, speed: 128, hue: 170, sat: 255 }, apps: [] },
  { id: 'rainbow', name: t('Rainbow'), desc: t('Classic color cycle'), icon: 'sparkles', rgb: { effect: 13, brightness: 220, speed: 110, hue: 0, sat: 255 }, apps: [] },
];

export const ACCENTS = [195, 265, 330, 12, 38, 140, 170, 230]; // hues in degrees for the profile color

export function makeProfile(partial = {}) {
  return { id: newId(), name: t('New profile'), accent: 195, icon: 'zap', apps: [], rgb: null, keymap: null, ...partial };
}
export function makeDefault(rgb = null) {
  return { id: 'default', name: t('Default'), accent: 195, icon: 'layout-dashboard', apps: [], rgb, keymap: null, isDefault: true };
}

/** Finds the profile that matches the program (process name). The default profile never counts as a match. */
export function matchProfile(profiles, exe) {
  const e = normalizeExe(exe); if (!e) return null;
  return profiles.find((p) => !p.isDefault && p.apps.some((a) => normalizeExe(a) === e)) || null;
}
/** Windows ignored when switching (desktop, taskbar, the app itself). */
const IGNORED = new Set(['explorer', 'searchhost', 'shellexperiencehost', 'startmenuexperiencehost', 'applicationframehost', 'textinputhost', 'lockapp', 'pxkeys', 'gmmk2 studio', 'electron', 'taskmgr', '']);
export const isIgnoredApp = (exe) => IGNORED.has(normalizeExe(exe));

export function loadProfiles(storage = globalThis.localStorage) {
  try { const v = JSON.parse(storage.getItem('gmmk2.profiles') || 'null'); if (Array.isArray(v) && v.some((p) => p.isDefault)) return v; } catch { /* create new */ }
  return [makeDefault()];
}
export const saveProfiles = (list, storage = globalThis.localStorage) => storage.setItem('gmmk2.profiles', JSON.stringify(list));
