// Entry point: pick the language first, then load the app (all modules read translations while they load).
import { applyDom, initI18n } from './i18n.js';

const N = window.studioNative;
await initI18n(N && N.locale, N && N.installerLocale);
applyDom();
await import('./ui.js');
