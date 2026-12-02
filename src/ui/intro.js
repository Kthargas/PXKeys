import { $, esc, state } from './core.js';
import { switchView } from './nav.js';
import { t } from '../i18n.js';

// ---------- First-run introduction ----------
const KEY = 'pxkeys.introDone';
const STEPS = [
  { t: t('Welcome to PXKeys'), body: () => t('Your control center for the Glorious GMMK2: change the layout, design the lighting, record macros and adapt everything automatically to the program that is in the foreground.') },
  { t: t('Your keyboard'), body: () => {
    if (state.mode === 'live') return t('Connected.') + ' ' + (state.fwDevice != null && state.fwInfo && state.fwDevice < state.fwInfo.version ? t('The keyboard still runs an older firmware – update it with one click in the “Firmware” section to get all the new features.') : t('The firmware is up to date.'));
    if (state.mode === 'demo') return t('You are in demo mode with a simulated keyboard. Plug in the GMMK2 via USB and click “Connect”.');
    return t('Plug in the GMMK2 via USB and click “Connect”. For macros, loops, base light and key-press effects you need the PXKeys firmware once (“Firmware” section) – it installs right from the app, no terminal needed.'); } },
  { t: t('Profiles per program'), body: () => t('Create profiles and assign programs to them. As soon as a program comes to the foreground, lighting and optionally the layout switch by themselves. The programs you used most recently are listed right in the profile editor.') },
  { t: t('Good to know'), body: () => '<ul><li>' + t('<kbd>Ctrl</kbd>+<kbd>K</kbd> opens the quick search for everything.') + '</li><li>' + t('<kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes layout changes.') + '</li><li>' + t('Right-click the PXKeys icon in the tray: switch profile, brightness, light off.') + '</li><li>' + t('Under “Backup” you can export everything to a file.') + '</li></ul>' },
];
let dlg = null;
export function showIntro(startStep = 0) {
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'intro'; document.body.append(dlg); }
  let i = startStep;
  const draw = () => {
    const s = STEPS[i], last = i === STEPS.length - 1;
    dlg.innerHTML = `<div class="intro"><div class="intro-step">${t('Step {i} of {n}', { i: i + 1, n: STEPS.length })}</div><h3>${esc(s.t)}</h3><div class="intro-body">${s.body()}</div>
      <div class="intro-dots">${STEPS.map((_, k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('')}</div>
      <div class="dlg-actions">${last ? "" : `<button class="btn" data-a="skip">${t('Skip')}</button>`}<span style="flex:1"></span>${i ? `<button class="btn" data-a="back">${t('Back')}</button>` : ''}<button class="btn primary" data-a="next">${last ? t('Let’s go') : t('Next')}</button></div></div>`;
  };
  dlg.onclick = (e) => {
    const a = e.target.closest('button')?.dataset.a; if (!a) return;
    if (a === 'back') { i--; draw(); } else if (a === 'next') { if (i < STEPS.length - 1) { i++; draw(); } else dlg.close(); } else dlg.close();
  };
  dlg.onclose = () => { localStorage.setItem(KEY, '1'); };
  draw(); if (!dlg.open) dlg.showModal();
}
export function maybeShowIntro() {
  if (localStorage.getItem(KEY)) return;
  setTimeout(() => { if (!$('#dlg').open && !localStorage.getItem(KEY)) showIntro(); }, 900);
  void switchView;
}
