// UI regression check in demo mode (http://localhost:PORT/?demo=1 served from the src folder).
// Paste into the browser console: clicks through all views and key features and returns a list.
(async () => {
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const q = (x) => document.querySelector(x), res = [], ok = (n, c, extra) => res.push((c ? 'OK   ' : 'FAIL') + ' ' + n + (extra ? ' – ' + extra : ''));
  localStorage.setItem('pxkeys.introDone', '1'); await w(1500);
  const api = window.__studioApi, s = window.__studio;
  ok('Starts without errors', !!api && !!s, api ? '' : 'window.__studioApi missing');
  if (!api) return res;
  for (const v of ['home', 'keys', 'rgb', 'colors', 'profiles', 'integrations', 'macros', 'actions', 'test', 'backup', 'settings']) { api.switchView(v); await w(500); ok('View ' + v, q('#view-' + v).classList.contains('on') && q('#tbTitle').textContent.length > 0); }
  // Keys: select, assign, undo, swap
  api.switchView('keys'); await w(300); const orig = q('#kbKeys .key[data-i="19"]').textContent; q('#kbKeys .key[data-i="19"]').click(); await w(100);
  const sr = q('#search'); sr.value = 'mute'; sr.dispatchEvent(new Event('input', { bubbles: true })); await w(100); q('#codeGrid .code').click(); await w(300);
  ok('Assign key (Mute)', q('#kbKeys .key[data-i="19"]').textContent === 'Mute');
  q('#undoBtn').click(); await w(300); ok('Undo', q('#kbKeys .key[data-i="19"]').textContent === orig); q('#redoBtn').click(); await w(300); ok('Redo', q('#kbKeys .key[data-i="19"]').textContent === 'Mute');
  const dt = new DataTransfer(); const a = q('#kbKeys .key[data-i="13"]'), b = q('#kbKeys .key[data-i="14"]'); const ca = a.textContent, cb = b.textContent;
  a.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt })); b.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); await w(300);
  ok('Swap keys (drag & drop)', q('#kbKeys .key[data-i="13"]').textContent === cb && q('#kbKeys .key[data-i="14"]').textContent === ca);
  // Lighting
  api.switchView('rgb'); await w(300); q('#fxList .chip[data-id="52"]').click(); await w(300);
  ok('Choose effect (heatmap)', s.sim.rgb.effect === 52 && !q('#baseBox').hidden);
  const on = q('#baseOn'); on.checked = true; on.dispatchEvent(new Event('input', { bubbles: true })); await w(600);
  ok('Base light on', s.sim.base.on === true);
  // Colors per key
  api.switchView('colors'); await w(400); q('#colorsPal .swatch[data-n="4"]').click(); await w(100);
  const k0 = q('#kbColors .key[data-i="20"]'); k0.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 })); window.dispatchEvent(new MouseEvent('mouseup')); await w(900);
  ok('Paint color per key', s.sim.rgb.effect === 57 && s.sim.perKey.on && s.rgb.perKey.map[s.rgb.perKey.map.findIndex((v) => v === 4)] === 4);
  // Profiles
  api.switchView('profiles'); await w(300); q('#profNew').click(); await w(150); q('.tpl[data-id="gaming"]').click(); await w(400);
  const prof = s.profiles.find((p) => p.name === 'Gaming'); ok('Create profile', !!prof);
  api.fg('wow'); await w(700); ok('Profile switches automatically (wow)', s.activeId === prof.id);
  api.fg('notepad'); await w(1900); ok('Back to the default profile', s.activeId === 'default');
  // Action keys (PX1 = previous, PX2 = next profile)
  s.sim.fireAction(1, true); await w(500); ok('Action key “Next profile”', s.activeId !== 'default'); s.sim.fireAction(0, true); await w(500); ok('Action key “Previous profile”', s.activeId === 'default');
  // Macros
  api.switchView('macros'); await w(300); q('[data-add=text]').click(); await w(100); const ta = q('.step textarea'); ta.value = 'Test'; ta.dispatchEvent(new Event('input', { bubbles: true }));
  q('[data-add=repeat]').click(); await w(100); q('[data-loop=hold]').click(); await w(200); q('#macSave').click(); await w(600);
  ok('Save macro', s.sim.macroBuf[0] === 84 && s.sim.loopCfg[0] === 1, 'Byte0=' + s.sim.macroBuf[0] + ' loop=' + s.sim.loopCfg[0]);
  // Integrations
  api.switchView('integrations'); await w(400); const mic = q('[data-k="mic.on"]'); mic.checked = true; mic.dispatchEvent(new Event('change', { bubbles: true }));
  api.rt.audio = { vol: 50, mute: false, micMute: true }; await w(600); ok('Microphone indicator', s.sim.indicators.size >= 1);
  mic.checked = false; mic.dispatchEvent(new Event('change', { bubbles: true })); await w(500);
  // Fn live
  const { LAYOUT_KEYS } = await import('./layout-data.js'); const { DEFAULT_KEYMAP } = await import('./default-keymap.js');
  const [fr, fc] = LAYOUT_KEYS[DEFAULT_KEYMAP[0].indexOf(0x5221)]; api.switchView('keys'); await w(400); s.sim.press(fr, fc, true); await w(400);
  ok('Fn live layer', s.liveLayer === 1); s.sim.press(fr, fc, false); await w(400); ok('Fn released', s.liveLayer === null);
  // Key test
  api.switchView('test'); await w(300); s.sim.press(LAYOUT_KEYS[19][0], LAYOUT_KEYS[19][1], true); await w(300);
  ok('Key test shows press', document.querySelectorAll('#kbTest .key.down').length === 1); s.sim.press(LAYOUT_KEYS[19][0], LAYOUT_KEYS[19][1], false);
  // Backup contains everything
  api.switchView('backup'); await w(300); let blob = null; const oc = URL.createObjectURL; URL.createObjectURL = (x) => { blob = x; return 'blob:x'; }; q('#exportBtn').click(); URL.createObjectURL = oc; await w(150);
  const bk = blob ? JSON.parse(await blob.text()) : null; ok('Backup complete', !!bk && Array.isArray(bk.macros) && !!bk.integrations && Array.isArray(bk.actions) && !!bk.rgb?.perKey);
  // Settings: licenses, introduction
  api.switchView('settings'); await w(400); q('#licBtn').click(); await w(150); ok('Licenses dialog', document.querySelectorAll('#licDlg details').length >= 4); q('#licClose').click();
  q('#introBtn').click(); await w(150); ok('Introduction opens', q('#intro').open); q('#intro').close();
  // Quick search
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); await w(300);
  ok('Quick search opens', q('#palette').open); q('#palette').close();
  return res;
})()
