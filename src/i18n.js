// Tiny gettext-style i18n: the English text is the key, locale files map it to a translation.
// Locale files live in ./locales/<code>.js and export default { 'English text': 'Translation', ... }.
export const LANGUAGES = [
  ['en', 'English'], ['de', 'Deutsch'], ['fr', 'Français'], ['es', 'Español'], ['it', 'Italiano'], ['pt-BR', 'Português (Brasil)'],
  ['nl', 'Nederlands'], ['pl', 'Polski'], ['ru', 'Русский'], ['ja', '日本語'], ['ko', '한국어'], ['zh-CN', '简体中文'],
];
const PREF_KEY = 'pxkeys.lang'; // 'auto' or a code from LANGUAGES

let dict = {}, current = 'en';
export const getLocale = () => current;
export const getPreference = () => { try { return localStorage.getItem(PREF_KEY) || 'auto'; } catch { return 'auto'; } };

/** Maps any BCP-47 tag (de-AT, pt-PT, zh-Hans-CN …) to the closest supported locale, else English. */
export function resolveLocale(tag) {
  const p = String(tag || '').toLowerCase().replace(/_/g, '-');
  const exact = LANGUAGES.find(([c]) => c.toLowerCase() === p); if (exact) return exact[0];
  if (p.startsWith('zh')) return 'zh-CN';
  if (p.startsWith('pt')) return 'pt-BR';
  const base = LANGUAGES.find(([c]) => c.toLowerCase() === p.split('-')[0]); return base ? base[0] : 'en';
}

export function t(key, params) {
  let s = Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : key;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m));
  return s;
}

// ---- static HTML: translate text nodes and some attributes whose trimmed content is a known key
const ATTRS = ['title', 'placeholder', 'aria-label'];
export function applyDom(root = document.body) {
  if (current === 'en') return;
  // elements with markup inside: the whole innerHTML is the key
  for (const el of root.querySelectorAll('[data-t-html]')) { const k = el.innerHTML.trim(); if (Object.prototype.hasOwnProperty.call(dict, k)) el.innerHTML = dict[k]; }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null); const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const n of nodes) {
    const raw = n.nodeValue, key = raw.trim(); if (!key || !Object.prototype.hasOwnProperty.call(dict, key)) continue;
    if (n.parentElement && (['SCRIPT', 'STYLE'].includes(n.parentElement.tagName) || n.parentElement.closest('[data-t-html]'))) continue;
    n.nodeValue = raw.replace(key, dict[key]);
  }
  for (const el of root.querySelectorAll(ATTRS.map((a) => `[${a}]`).join(','))) {
    for (const a of ATTRS) { const v = el.getAttribute(a); if (v && Object.prototype.hasOwnProperty.call(dict, v)) el.setAttribute(a, dict[v]); }
  }
}

export async function loadLocale(code) {
  current = code; dict = {};
  if (code !== 'en') { try { dict = (await import(`./locales/${code}.js`)).default; } catch { current = 'en'; } }
  document.documentElement.lang = current;
}
/** Saves the preference ('auto' or a code); the caller reloads the page to re-render everything. */
export function setPreference(pref) { try { localStorage.setItem(PREF_KEY, pref); } catch { /* ignore */ } }

/** Chooses the language: saved preference, else the language picked in the installer (first run), else the system language. */
export async function initI18n(systemTag, installerTag) {
  let pref = getPreference();
  if (pref === 'auto' && !localStorage.getItem(PREF_KEY) && installerTag) { pref = resolveLocale(installerTag); setPreference(pref); }
  await loadLocale(pref === 'auto' ? resolveLocale(systemTag || navigator.language) : resolveLocale(pref));
}
