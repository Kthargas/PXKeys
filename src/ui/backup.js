import { DEFAULT_KEYMAP } from '../default-keymap.js';
import { LAYOUT_KEYS, MATRIX_COLS, MATRIX_ROWS } from '../layout-data.js';
import { saveMacros } from '../macros.js';
import { loadActions, saveActions } from './actions.js';
import { $, ask, guard, saveProf, state, toast } from './core.js';
import { integ, saveInteg, syncIntegSources } from './integrations-ui.js';
import { mac, renderMacros, saveMacrosToDevice } from './macros-ui.js';
import { refreshAll } from './home.js';
import { commitKeymap, refreshKeys, refreshTestKeys } from './keyboard.js';
import { applyRgb } from './rgb.js';

// ---------- Sicherung ----------
const toMatrix = (flat) => { const m = Array.from({ length: MATRIX_ROWS }, () => new Array(MATRIX_COLS).fill(0)); LAYOUT_KEYS.forEach(([r, c], i) => { m[r][c] = flat[i]; }); return m; };
export function bindBackup() {
  $('#exportBtn').onclick = guard(async () => {
    const data = { format: 'gmmk2-studio', version: 3, app: 'PXKeys', appVersion: state.appVersion || null, keyboard: 'GMMK2 96 ISO', layers: state.layers, keymap: state.keymap, rgb: state.rgb, profiles: state.profiles, macros: mac.list, macroLayout: mac.layout, integrations: integ, actions: loadActions(), savedAt: new Date().toISOString() };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    a.download = `pxkeys-sicherung-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Sicherung gespeichert');
  });
  $('#importFile').onchange = guard(async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; const data = JSON.parse(await f.text());
    const ok = data.format === 'gmmk2-studio' && Array.isArray(data.keymap) && data.keymap.every((l) => Array.isArray(l) && l.length === MATRIX_ROWS && l.every((r) => Array.isArray(r) && r.length === MATRIX_COLS && r.every((n) => Number.isInteger(n) && n >= 0 && n <= 0xffff)));
    if (!ok) throw new Error('Das ist keine gültige Sicherung.');
    if (!(await ask('Sicherung einspielen?', `Belegung (${Math.min(data.keymap.length, state.layers)} Layer), Beleuchtung${data.profiles ? ', Profile' : ''}${data.macros ? ', Makros' : ''}${data.integrations ? ' und Integrationen' : ''} werden überschrieben.`, 'Einspielen'))) return;
    const km = state.keymap.map((layer, l) => data.keymap[l] || layer); await state.via.writeKeymap(km); state.keymap = km;
    if (data.rgb) await applyRgb(data.rgb);
    if (Array.isArray(data.profiles) && data.profiles.some((p) => p.isDefault)) { state.profiles = data.profiles; state.selProfile = 'default'; saveProf(); }
    if (Array.isArray(data.macros)) {
      mac.list = Array.from({ length: mac.count }, (_, i) => { const m = data.macros[i] || {}; return { name: String(m.name || '').slice(0, 32), steps: Array.isArray(m.steps) ? m.steps : [], loop: m.loop && ['once', 'hold', 'toggle'].includes(m.loop.mode) ? { mode: m.loop.mode, gap: Math.max(0, Math.min(3150, Number(m.loop.gap) || 0)) } : { mode: 'once', gap: 0 } }; });
      if (data.macroLayout === 'us' || data.macroLayout === 'de') { mac.layout = data.macroLayout; localStorage.setItem('gmmk2.macroLayout', mac.layout); }
      saveMacros(mac.list); await saveMacrosToDevice(); renderMacros();
    }
    if (data.integrations && typeof data.integrations === 'object') { for (const k of Object.keys(integ)) if (data.integrations[k]) Object.assign(integ[k], data.integrations[k]); saveInteg(); syncIntegSources(); }
    if (Array.isArray(data.actions)) saveActions(data.actions);
    state.keymapOwner = null; commitKeymap(); refreshKeys(); refreshTestKeys(); refreshAll(); toast('Sicherung eingespielt');
  });
  $('#factoryBtn').onclick = guard(async () => {
    if (!(await ask('Auf Standard zurücksetzen?', 'Alle Layer werden auf die Firmware-Vorlage zurückgesetzt. Eigene Belegungen gehen verloren (vorher sichern!).', 'Zurücksetzen'))) return;
    const km = state.keymap.map((_, l) => toMatrix(DEFAULT_KEYMAP[l] || new Array(LAYOUT_KEYS.length).fill(1)));
    await state.via.writeKeymap(km); state.keymap = km; commitKeymap(); refreshKeys(); refreshTestKeys(); toast('Standard-Belegung wiederhergestellt');
  });
  $('#bootBtn').onclick = guard(async () => {
    if (!(await ask('Bootloader starten?', 'Die Tastatur ist danach nicht mehr als Tastatur nutzbar, bis du das USB-Kabel neu einsteckst oder Firmware flashst. Maus bereithalten!', 'Bootloader starten'))) return;
    if (state.mode === 'demo') return toast('Demo: Der Bootloader würde jetzt starten.'); await state.via.bootloader(); toast('Bootloader gestartet');
  });
  $('#eepromBtn').onclick = guard(async () => {
    if (!(await ask('EEPROM zurücksetzen?', 'Belegung und Beleuchtung der Tastatur werden gelöscht. Danach USB neu einstecken.', 'Löschen'))) return;
    await state.via.eepromReset(); toast(state.mode === 'demo' ? 'Demo: EEPROM „gelöscht“' : 'EEPROM zurückgesetzt – bitte USB neu einstecken');
  });
}
