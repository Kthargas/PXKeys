import { icon } from '../icons.js';
import { $, $$, state, view } from './core.js';
import { refreshHome } from './home.js';
import { renderIntegrations, syncIntegSources } from './integrations-ui.js';
import { fitAll, refreshSelBar } from './keyboard.js';
import { layerPoll } from './layerlive.js';
import { showColors } from './colors.js';
import { renderActionsView } from './actions.js';
import { mac, renderMacros, stopRecording } from './macros-ui.js';
import { openPalette } from './palette.js';
import { renderProfiles } from './profiles-ui.js';
import { renderSettings } from './settings.js';
import { pollMatrix } from './test.js';
import { t } from '../i18n.js';

// ---------- Navigation ----------
export const NAV = [
  { id: 'home', label: t('Home'), icon: 'layout-dashboard' }, { id: 'keys', label: t('Keys'), icon: 'keyboard' },
  { id: 'rgb', label: t('Lighting'), icon: 'sparkles' }, { id: 'colors', label: t('Colors'), icon: 'palette' }, { id: 'profiles', label: t('Profiles'), icon: 'layers' }, { id: 'integrations', label: t('Integrations'), icon: 'link' }, { id: 'macros', label: t('Macros'), icon: 'wand-sparkles' }, { id: 'actions', label: t('Actions'), icon: 'zap' }, { sep: true },
  { id: 'test', label: t('Key test'), icon: 'activity' }, { id: 'backup', label: t('Backup'), icon: 'archive' },
  { id: 'fw', label: t('Firmware'), icon: 'cpu', hidden: true }, { id: 'settings', label: t('Settings'), icon: 'settings' }, { sep: true },
  { id: '_palette', label: t('Quick search'), icon: 'zap', kbd: t('Ctrl K') },
];
export function renderNav() {
  $('#nav').innerHTML = NAV.map((n) => n.sep ? '<div class="sep"></div>'
    : `<button data-view="${n.id}" ${n.hidden ? 'hidden' : ''} class="${n.id === state.view ? 'on' : ''}">${icon(n.icon, 18)}<span>${n.label}</span>${n.kbd ? `<kbd>${n.kbd}</kbd>` : ''}</button>`).join('');
}
export function switchView(v) {
  if (v === '_palette') return openPalette();
  state.view = v; state.capture = false; if (v !== 'macros' && typeof mac !== 'undefined' && mac.rec) stopRecording();
  $$('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.view === v)); $('#tbTitle').textContent = NAV.find((n) => n.id === v)?.label || '';
  $$('.view').forEach((s) => s.classList.toggle('on', s.id === 'view-' + v));
  $('#main').scrollTop = 0;
  if (v === 'test') pollMatrix();
  if (v === 'profiles') renderProfiles();
  if (v === 'integrations') renderIntegrations();
  if (v === 'macros') renderMacros();
  if (v === 'colors') showColors();
  if (v === 'actions') renderActionsView();
  syncIntegSources();
  if (v === 'settings') renderSettings();
  if (v === 'home') refreshHome();
  requestAnimationFrame(fitAll); refreshSelBar(); layerPoll();
}
