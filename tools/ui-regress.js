// Regressionsprüfung der Oberfläche im Demo-Modus (http://localhost:PORT/?demo=1 aus dem Ordner src).
// Im Browser-Konsolenfenster einfügen: durchklickt alle Ansichten und wichtige Funktionen und gibt eine Liste aus.
(async () => {
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const q = (x) => document.querySelector(x), res = [], ok = (n, c, extra) => res.push((c ? 'OK   ' : 'FEHLT') + ' ' + n + (extra ? ' – ' + extra : ''));
  localStorage.setItem('pxkeys.introDone', '1'); await w(1500);
  const api = window.__studioApi, s = window.__studio;
  ok('Start ohne Fehler', !!api && !!s, api ? '' : 'window.__studioApi fehlt');
  if (!api) return res;
  for (const v of ['home', 'keys', 'rgb', 'colors', 'profiles', 'integrations', 'macros', 'actions', 'test', 'backup', 'settings']) { api.switchView(v); await w(500); ok('Ansicht ' + v, q('#view-' + v).classList.contains('on') && q('#tbTitle').textContent.length > 0); }
  // Tasten: auswählen, zuweisen, rückgängig, tauschen
  api.switchView('keys'); await w(300); const orig = q('#kbKeys .key[data-i="19"]').textContent; q('#kbKeys .key[data-i="19"]').click(); await w(100);
  const sr = q('#search'); sr.value = 'stumm'; sr.dispatchEvent(new Event('input', { bubbles: true })); await w(100); q('#codeGrid .code').click(); await w(300);
  ok('Taste belegen (Mute)', q('#kbKeys .key[data-i="19"]').textContent === 'Mute');
  q('#undoBtn').click(); await w(300); ok('Rückgängig', q('#kbKeys .key[data-i="19"]').textContent === orig); q('#redoBtn').click(); await w(300); ok('Wiederholen', q('#kbKeys .key[data-i="19"]').textContent === 'Mute');
  const dt = new DataTransfer(); const a = q('#kbKeys .key[data-i="13"]'), b = q('#kbKeys .key[data-i="14"]'); const ca = a.textContent, cb = b.textContent;
  a.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: dt })); b.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); await w(300);
  ok('Tasten tauschen (Drag & Drop)', q('#kbKeys .key[data-i="13"]').textContent === cb && q('#kbKeys .key[data-i="14"]').textContent === ca);
  // Beleuchtung
  api.switchView('rgb'); await w(300); q('#fxList .chip[data-id="52"]').click(); await w(300);
  ok('Effekt wählen (Heatmap)', s.sim.rgb.effect === 52 && !q('#baseBox').hidden);
  const on = q('#baseOn'); on.checked = true; on.dispatchEvent(new Event('input', { bubbles: true })); await w(600);
  ok('Basislicht an', s.sim.base.on === true);
  // Farben pro Taste
  api.switchView('colors'); await w(400); q('#colorsPal .swatch[data-n="4"]').click(); await w(100);
  const k0 = q('#kbColors .key[data-i="20"]'); k0.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 })); window.dispatchEvent(new MouseEvent('mouseup')); await w(900);
  ok('Farbe pro Taste malen', s.sim.rgb.effect === 57 && s.sim.perKey.on && s.rgb.perKey.map[s.rgb.perKey.map.findIndex((v) => v === 4)] === 4);
  // Profile
  api.switchView('profiles'); await w(300); q('#profNew').click(); await w(150); q('.tpl[data-id="gaming"]').click(); await w(400);
  const prof = s.profiles.find((p) => p.name === 'Gaming'); ok('Profil anlegen', !!prof);
  api.fg('wow'); await w(700); ok('Profil wechselt automatisch (wow)', s.activeId === prof.id);
  api.fg('notepad'); await w(1900); ok('Zurück zum Standardprofil', s.activeId === 'default');
  // Aktionstasten (PX1 = vorheriges, PX2 = nächstes Profil)
  s.sim.fireAction(1, true); await w(500); ok('Aktionstaste „Nächstes Profil“', s.activeId !== 'default'); s.sim.fireAction(0, true); await w(500); ok('Aktionstaste „Vorheriges Profil“', s.activeId === 'default');
  // Makros
  api.switchView('macros'); await w(300); q('[data-add=text]').click(); await w(100); const ta = q('.step textarea'); ta.value = 'Test'; ta.dispatchEvent(new Event('input', { bubbles: true }));
  q('[data-add=repeat]').click(); await w(100); q('[data-loop=hold]').click(); await w(200); q('#macSave').click(); await w(600);
  ok('Makro speichern', s.sim.macroBuf[0] === 84 && s.sim.loopCfg[0] === 1, 'Byte0=' + s.sim.macroBuf[0] + ' loop=' + s.sim.loopCfg[0]);
  // Integrationen
  api.switchView('integrations'); await w(400); const mic = q('[data-k="mic.on"]'); mic.checked = true; mic.dispatchEvent(new Event('change', { bubbles: true }));
  api.rt.audio = { vol: 50, mute: false, micMute: true }; await w(600); ok('Mikrofon-Anzeige', s.sim.indicators.size >= 1);
  mic.checked = false; mic.dispatchEvent(new Event('change', { bubbles: true })); await w(500);
  // Fn-Live
  const { LAYOUT_KEYS } = await import('./layout-data.js'); const { DEFAULT_KEYMAP } = await import('./default-keymap.js');
  const [fr, fc] = LAYOUT_KEYS[DEFAULT_KEYMAP[0].indexOf(0x5221)]; api.switchView('keys'); await w(400); s.sim.press(fr, fc, true); await w(400);
  ok('Fn-Live-Layer', s.liveLayer === 1); s.sim.press(fr, fc, false); await w(400); ok('Fn losgelassen', s.liveLayer === null);
  // Tastentest
  api.switchView('test'); await w(300); s.sim.press(LAYOUT_KEYS[19][0], LAYOUT_KEYS[19][1], true); await w(300);
  ok('Tastentest zeigt Druck', document.querySelectorAll('#kbTest .key.down').length === 1); s.sim.press(LAYOUT_KEYS[19][0], LAYOUT_KEYS[19][1], false);
  // Sicherung enthält alles
  api.switchView('backup'); await w(300); let blob = null; const oc = URL.createObjectURL; URL.createObjectURL = (x) => { blob = x; return 'blob:x'; }; q('#exportBtn').click(); URL.createObjectURL = oc; await w(150);
  const bk = blob ? JSON.parse(await blob.text()) : null; ok('Sicherung vollständig', !!bk && Array.isArray(bk.macros) && !!bk.integrations && Array.isArray(bk.actions) && !!bk.rgb?.perKey);
  // Einstellungen: Lizenzen, Einführung
  api.switchView('settings'); await w(400); q('#licBtn').click(); await w(150); ok('Lizenzen-Dialog', document.querySelectorAll('#licDlg details').length >= 4); q('#licClose').click();
  q('#introBtn').click(); await w(150); ok('Einführung öffnet', q('#intro').open); q('#intro').close();
  // Schnellsuche
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); await w(300);
  ok('Schnellsuche öffnet', q('#palette').open); q('#palette').close();
  return res;
})()
