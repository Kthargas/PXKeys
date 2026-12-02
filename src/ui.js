import { setGerman } from './keycodes.js';
import { LAYOUT_KEYS } from './layout-data.js';
import { bindTray } from './ui/actions.js';
import { bindColors } from './ui/colors.js';
import { bindBackup } from './ui/backup.js';
import { connect, isViaDevice, startDemo } from './ui/connection.js';
import { $, N, state, toast, view } from './ui/core.js';
import { maybeShowIntro } from './ui/intro.js';
import { initFw } from './ui/firmware.js';
import { lightLoop, renderStats } from './ui/home.js';
import { applyDim, bindIntegrations, initIntegrations, integ, renderIntegrations, rt, saveInteg } from './ui/integrations-ui.js';
import { bindDragDrop, bindUndo, buildKeyboard, fitAll, refreshKeys, refreshSelBar, refreshTestKeys, renderGrid, renderTabs, selectKey } from './ui/keyboard.js';
import { bindMacros, mac, renderMacros } from './ui/macros-ui.js';
import { renderNav, switchView } from './ui/nav.js';
import { bindPalette } from './ui/palette.js';
import { applyProfile, bindProfiles, onForeground, setAuto } from './ui/profiles-ui.js';
import { bindRgbInputs, buildEffects } from './ui/rgb.js';
import { initTitlebar } from './ui/settings.js';
import { osDown } from './ui/test.js';

// ---------- Start ----------
function init() {
  renderNav(); setGerman(true); initTitlebar();
  view.keyEls = buildKeyboard($('#kbKeys'), selectKey); view.testEls = buildKeyboard($('#kbTest'), () => {}); view.homeEls = buildKeyboard($('#kbHome'), () => {});
  $('#kbHome').classList.add('glow'); $('#kbKeys').classList.add('glow'); $('#testTotal').textContent = LAYOUT_KEYS.length;
  $('#nav').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) switchView(b.dataset.view); });
  $('#sideProfile').onclick = () => { state.selProfile = state.activeId; switchView('profiles'); };
  $('#deToggle').addEventListener('change', (e) => { setGerman(e.target.checked); refreshKeys(); refreshTestKeys(); renderGrid(); });
  $('#search').addEventListener('input', (e) => { state.query = e.target.value.trim(); renderTabs(); renderGrid(); });
  $('#testReset').onclick = () => { state.seen.clear(); osDown.clear(); $('#testCount').textContent = 0; view.testEls.forEach((e) => e.classList.remove('seen')); };
  $('#connectBtn').onclick = () => connect(true);
  $('#autoToggle').onchange = (e) => setAuto(e.target.checked); $('#autoToggle2').onchange = (e) => setAuto(e.target.checked);
  $('#sideProfile').innerHTML = ''; renderTabs(); renderGrid(); buildEffects(); bindRgbInputs(); bindBackup(); bindDragDrop(); bindUndo(); bindTray(); bindColors(); bindProfiles(); bindPalette(); refreshSelBar(); renderStats();
  new ResizeObserver(() => fitAll()).observe($('#main')); requestAnimationFrame(fitAll); requestAnimationFrame(lightLoop);
  initFw(); bindIntegrations(); initIntegrations(); bindMacros();
  if (N) { N.onForeground(onForeground); N.fgCurrent().then((n) => { if (n) onForeground(n); }); }
  if (navigator.hid) {
    navigator.hid.addEventListener('disconnect', (e) => { if (state.flashing) return; if (state.mode === 'live' && isViaDevice(e.device)) { state.via = null; state.mode = 'none'; toast('Tastatur getrennt', true); startDemo('die Tastatur wurde getrennt.'); } });
    navigator.hid.addEventListener('connect', (e) => { if (!state.flashing && isViaDevice(e.device) && state.mode !== 'live') connect(false); });
  }
  maybeShowIntro();
  if (N && N.log) { window.addEventListener('error', (e) => N.log('error', `${e.message} @ ${e.filename}:${e.lineno}`)); window.addEventListener('unhandledrejection', (e) => N.log('error', 'Promise: ' + ((e.reason && e.reason.stack) || e.reason))); }
  if (new URLSearchParams(location.search).get('demo')) startDemo('Demo gewünscht.'); else connect(false);
}
init();
window.__studio = state; window.__studioApi = { fg: onForeground, applyProfile, switchView, rt, integ, saveInteg, renderIntegrations, applyDim, mac, renderMacros };
