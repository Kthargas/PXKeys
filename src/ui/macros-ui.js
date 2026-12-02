import { icon } from '../icons.js';
import { CATEGORIES, EVENT_CODES, describe } from '../keycodes.js';
import { byteToCfg, cfgToByte, decodeBytes, encodeSteps, joinMacros, loadMacros, saveMacros, splitMacros, usedBytes } from '../macros.js';
import { $, accentBg, ask, esc, guard, same, state, toast } from './core.js';
import { renderGrid, renderTabs } from './keyboard.js';
import { switchView } from './nav.js';

// ---------- Makros ----------
export const mac = { list: loadMacros(16), count: 16, size: 285, sel: 0, layout: localStorage.getItem('gmmk2.macroLayout') || 'de', rec: null, loaded: false };
const macroKeyOptions = () => CATEGORIES.filter((c) => ['letters', 'numbers', 'edit', 'fkeys', 'numpad', 'mods'].includes(c.id)).flatMap((c) => c.codes)
  .map((c) => `<option value="${c}">${esc(describe(c).cap || '–')} · ${esc(describe(c).title.replace(/ \(.*\)$/, ''))}</option>`).join('');
const macroBytes = (m) => encodeSteps(m.steps, mac.layout);
const macroTotal = () => usedBytes(mac.list.map((m) => macroBytes(m).bytes));

/** Beim Verbinden: Makros von der Tastatur lesen. Stimmen sie mit den gespeicherten (Namen, Schritte) überein, bleiben diese erhalten. */
export async function loadMacrosFromDevice() {
  try {
    mac.count = await state.via.macroCount(); mac.size = await state.via.macroBufferSize();
    const dev = splitMacros(await state.via.readMacroBuffer(mac.size), mac.count);
    if (mac.list.length !== mac.count) mac.list = loadMacros(mac.count);
    if (macroTotal() > mac.size) { toast(`Achtung: Deine gespeicherten Makros brauchen ${macroTotal()} Bytes, die Tastatur hat nur ${mac.size}. Bitte kürzen und speichern.`, true); mac.loaded = true; return; }
    dev.forEach((bytes, i) => { if (!same(bytes, macroBytes(mac.list[i]).bytes)) mac.list[i] = { name: mac.list[i].name, steps: decodeBytes(bytes), loop: mac.list[i].loop }; });
    if ((state.fwDevice ?? 0) >= 6) (await state.via.macroLoopGet()).forEach((b, i) => { if (mac.list[i]) mac.list[i].loop = byteToCfg(b); });
    saveMacros(mac.list); mac.loaded = true;
  } catch (e) { mac.loaded = false; }
}
export const saveMacrosToDevice = guard(async () => {
  const all = mac.list.map(macroBytes), skipped = [...new Set(all.flatMap((r) => r.skipped))];
  if (skipped.length) throw new Error('Diese Zeichen kann die Tastatur nicht tippen: ' + skipped.join(' '));
  const buf = joinMacros(all.map((r) => r.bytes), mac.size);
  await state.via.writeMacroBuffer(buf);
  if ((state.fwDevice ?? 0) >= 6) await state.via.macroLoopSet(mac.list.map((m) => cfgToByte(m.loop)));
  saveMacros(mac.list); renderMacros(); toast('Makros auf der Tastatur gespeichert');
});
function macroName(i) { return mac.list[i]?.name || `Makro ${i}`; }

function stepHTML(s, i) {
  const keySel = (kc, attr) => `<select data-sf="${attr}">${macroKeyOptions().replace(`value="${kc}"`, `value="${kc}" selected`)}</select>`;
  let body = '';
  if (s.t === 'text') body = `<span class="stype">Text</span><textarea data-sf="v" rows="2" spellcheck="false" placeholder="Text, der getippt wird">${esc(s.v || '')}</textarea>`;
  else if (s.t === 'tap') body = `<span class="stype">Taste tippen</span>${keySel(s.kc, 'kc')}`;
  else if (s.t === 'down') body = `<span class="stype">Taste drücken</span>${keySel(s.kc, 'kc')}`;
  else if (s.t === 'up') body = `<span class="stype">Taste loslassen</span>${keySel(s.kc, 'kc')}`;
  else if (s.t === 'delay') body = `<span class="stype">Pause</span><input type="number" data-sf="ms" min="0" max="99999" step="10" value="${s.ms}"> <span class="muted">ms</span>`;
  else if (s.t === 'combo') body = `<span class="stype">Kombination</span>${[['Strg', 0xe0], ['Shift', 0xe1], ['Alt', 0xe2], ['Win', 0xe3], ['Alt Gr', 0xe6]].map(([n, k]) => `<label class="check"><input type="checkbox" data-mod="${k}" ${(s.mods || []).includes(k) ? 'checked' : ''}> ${n}</label>`).join('')} + ${keySel(s.kc, 'kc')}`;
  else if (s.t === 'repeat') body = `<span class="stype">Wiederholung</span><span class="muted">die nächsten</span><input type="number" data-sf="k" min="1" max="20" step="1" value="${s.k}"><span class="muted">Schritte</span><input type="number" data-sf="n" min="1" max="99" step="1" value="${s.n}"><span class="muted">× ausführen</span>`;
  else body = `<span class="stype">Unbekannt</span><code>${s.bytes.map((b) => b.toString(16).padStart(2, '0')).join(' ')}</code>`;
  return `<div class="step" data-i="${i}"><span class="grip" draggable="true" title="Ziehen zum Umsortieren">${icon('grip-vertical', 16)}</span>${body}<span class="step-tools"><button class="icon-btn" data-sa="up" title="Nach oben">↑</button><button class="icon-btn" data-sa="down" title="Nach unten">↓</button><button class="icon-btn" data-sa="del" title="Entfernen">${icon('x', 14)}</button></span></div>`;
}
export function renderMacros() {
  const box = $('#macroBox'); if (!box) return; const m = mac.list[mac.sel], total = macroTotal(), mine = macroBytes(m), pct = Math.min(100, Math.round((total / mac.size) * 100));
  const lp = m.loop || { mode: 'once', gap: 0 }, fwLoop = state.mode !== 'live' || (state.fwDevice ?? 0) >= 6;
  const loopHTML = `<div class="loopbox"><div class="lh"><b>Ablauf</b><span class="muted">Wie oft läuft das Makro, wenn du die Taste drückst?</span></div>
    <div class="seg">${[['once', 'Einmal'], ['hold', 'Solange Taste gehalten'], ['toggle', 'Umschalten (Endlosschleife)']].map(([k, l]) => `<button class="segb ${lp.mode === k ? 'on' : ''}" data-loop="${k}" ${!fwLoop && k !== 'once' ? 'disabled title="Dafür ist Firmware v6 nötig (Bereich Firmware)"' : ''}>${l}</button>`).join('')}</div>
    ${lp.mode !== 'once' ? `<label class="slider"><span>Pause zwischen den Durchläufen <b id="loopGapV">${lp.gap} ms</b></span><input type="range" id="loopGap" min="0" max="3150" step="50" value="${lp.gap}"></label><p class="muted small" style="margin:0">${lp.mode === 'hold' ? 'Das Makro läuft immer wieder, solange du die Taste gedrückt hältst.' : 'Der erste Druck startet die Schleife, derselbe Druck (oder ein anderes Makro) beendet sie.'} Gilt nach „Auf Tastatur speichern“ direkt in der Tastatur.</p>` : ''}</div>`;
  box.innerHTML = `
    <div class="card capbar"><div><b>Speicher auf der Tastatur</b><div class="muted">${total} von ${mac.size} Bytes belegt · ${mac.count} Plätze. Text aus normalen Buchstaben und Zahlen braucht ein Byte pro Zeichen, Sonderzeichen mehr.</div></div>
      <div class="capmeter"><i style="width:${pct}%;background:${pct > 90 ? 'var(--bad)' : pct > 70 ? 'var(--warn)' : 'var(--accent)'}"></i></div></div>
    <div class="mac-layout">
      <div class="mac-list">${mac.list.map((x, i) => `<button class="mslot ${i === mac.sel ? 'sel' : ''}" data-slot="${i}"><span class="mnum">M${i}</span><span class="mname">${esc(x.name || (x.steps.length ? 'Ohne Namen' : 'leer'))}</span><small>${x.loop && x.loop.mode !== 'once' ? '<span class="loopmark" title="läuft als Schleife">⟳</span> ' : ''}${x.steps.length ? macroBytes(x).bytes.length + ' B' : ''}</small></button>`).join('')}</div>
      <div class="card mac-editor">
        <div class="ed-top"><span class="pdot" style="background:${accentBg(265)};width:44px;height:44px;border-radius:13px">${icon('wand-sparkles', 22)}</span><input type="text" id="macName" value="${esc(m.name)}" placeholder="Name des Makros (z. B. Begrüßung)" maxlength="32">
          <label class="slider" style="min-width:190px"><span>PC-Tastaturlayout</span><select id="macLayout"><option value="de" ${mac.layout === 'de' ? 'selected' : ''}>Deutsch</option><option value="us" ${mac.layout === 'us' ? 'selected' : ''}>US (englisch)</option></select></label></div>
        <div class="steps-list">${m.steps.length ? m.steps.map(stepHTML).join('') : '<div class="empty">Noch keine Schritte. Füge unten Text, Tasten oder Pausen hinzu – oder nimm echte Tastendrücke auf.</div>'}</div>
        <div class="row"><button class="btn sm" data-add="text">+ Text</button><button class="btn sm" data-add="tap">+ Taste</button><button class="btn sm" data-add="combo">+ Kombination</button><button class="btn sm" data-add="delay">+ Pause</button><button class="btn sm" data-add="repeat">+ Wiederholung</button>
          <span class="spacer"></span><button class="btn sm ${mac.rec ? 'danger' : ''}" id="macRec">${mac.rec ? '■ Aufnahme beenden' : '● Tastendrücke aufnehmen'}</button></div>
        ${mac.rec ? '<div class="hintbox">Aufnahme läuft – drücke jetzt die Tasten, die das Makro ausführen soll. Pausen werden mit aufgenommen.</div>' : ''}
        ${loopHTML}
        <div class="row" style="justify-content:space-between;border-top:1px solid var(--line);padding-top:16px"><div class="muted" id="macInfo">${mine.bytes.length} Bytes${mine.skipped.length ? ' · nicht tippbar: ' + esc(mine.skipped.join(' ')) : ''}</div>
          <div class="row"><button class="btn sm" id="macAssign">Auf eine Taste legen</button><button class="btn sm danger" id="macClear">Leeren</button><button class="btn primary" id="macSave">Auf Tastatur speichern</button></div></div>
      </div></div>`;
}
export function stopRecording() {
  if (!mac.rec) return; const steps = [], rec = mac.rec.steps; mac.rec = null;
  for (let i = 0; i < rec.length; i++) { // „drücken + gleich loslassen“ der gleichen Taste = tippen
    const a = rec[i], b = rec[i + 1]; if (a.t === 'down' && b && b.t === 'up' && b.kc === a.kc) { steps.push({ t: 'tap', kc: a.kc }); i++; } else steps.push(a);
  }
  mac.list[mac.sel].steps.push(...steps); saveMacros(mac.list); renderMacros();
}
export function macRecordKey(e, isDown) {
  const kc = EVENT_CODES[e.code]; if (kc == null || e.repeat) return; e.preventDefault();
  const now = performance.now(), gap = now - mac.rec.last; mac.rec.last = now;
  if (mac.rec.steps.length && gap >= 40) mac.rec.steps.push({ t: 'delay', ms: Math.min(5000, Math.round(gap / 10) * 10) });
  mac.rec.steps.push({ t: isDown ? 'down' : 'up', kc });
}
export function bindMacros() {
  const box = $('#macroBox'); if (!box) return;
  // Export / Import aller Makros
  $('#macExport').onclick = () => {
    const data = { format: 'pxkeys-macros', version: 1, layout: mac.layout, macros: mac.list, savedAt: new Date().toISOString() };
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = `pxkeys-makros-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Makros exportiert');
  };
  $('#macImport').onchange = guard(async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; const data = JSON.parse(await f.text());
    if (data.format !== 'pxkeys-macros' || !Array.isArray(data.macros)) throw new Error('Das ist keine Makro-Datei von PXKeys.');
    const layout = data.layout === 'us' ? 'us' : 'de', okType = ['text', 'tap', 'down', 'up', 'combo', 'delay', 'repeat', 'raw'];
    const list = Array.from({ length: mac.count }, (_, i) => { const m = data.macros[i] || {}; return { name: String(m.name || '').slice(0, 32), steps: (Array.isArray(m.steps) ? m.steps : []).filter((s) => s && okType.includes(s.t)), loop: m.loop && ['once', 'hold', 'toggle'].includes(m.loop.mode) ? { mode: m.loop.mode, gap: Math.max(0, Math.min(3150, Number(m.loop.gap) || 0)) } : { mode: 'once', gap: 0 } }; });
    const total = usedBytes(list.map((m) => encodeSteps(m.steps, layout).bytes));
    if (total > mac.size) throw new Error(`Die Makros brauchen ${total} Bytes, die Tastatur hat nur ${mac.size}.`);
    if (!(await ask('Makros importieren?', `Alle ${mac.count} Makro-Plätze werden ersetzt (${total} von ${mac.size} Bytes). Auf der Tastatur gilt es erst nach „Auf Tastatur speichern“.`, 'Importieren'))) return;
    mac.list = list; mac.layout = layout; localStorage.setItem('gmmk2.macroLayout', layout); saveMacros(mac.list); mac.sel = 0; renderMacros(); toast('Makros importiert – jetzt auf die Tastatur speichern');
  });
  // Schritte per Ziehen umsortieren
  let dragFrom = null;
  box.addEventListener('dragstart', (e) => { const g = e.target.closest('.grip'); if (!g) return; const st = g.closest('.step'); dragFrom = +st.dataset.i; e.dataTransfer.setData('text/plain', 'step:' + dragFrom); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setDragImage(st, 12, 12); } catch { /* egal */ } st.classList.add('dragging'); });
  box.addEventListener('dragend', () => { dragFrom = null; box.querySelectorAll('.step.dragging, .step.dragover').forEach((s) => s.classList.remove('dragging', 'dragover')); });
  box.addEventListener('dragover', (e) => { if (dragFrom == null) return; const st = e.target.closest('.step'); if (!st) return; e.preventDefault(); box.querySelectorAll('.step.dragover').forEach((s) => s.classList.remove('dragover')); st.classList.add('dragover'); });
  box.addEventListener('drop', (e) => {
    if (dragFrom == null) return; const st = e.target.closest('.step'); if (!st) return; e.preventDefault();
    const to = +st.dataset.i, m = mac.list[mac.sel]; if (to !== dragFrom) { const [it] = m.steps.splice(dragFrom, 1); m.steps.splice(to, 0, it); saveMacros(mac.list); } dragFrom = null; renderMacros();
  });
  box.addEventListener('click', guard(async (e) => {
    const slot = e.target.closest('[data-slot]'); if (slot) { stopRecording(); mac.sel = +slot.dataset.slot; return renderMacros(); }
    const add = e.target.closest('[data-add]'), act = e.target.closest('[data-sa]'), m = mac.list[mac.sel], lb = e.target.closest('[data-loop]');
    if (lb && !lb.disabled) { m.loop = { ...(m.loop || { mode: 'once', gap: 0 }), mode: lb.dataset.loop }; saveMacros(mac.list); return renderMacros(); }
    if (add) {
      const t = add.dataset.add; m.steps.push(t === 'text' ? { t, v: '' } : t === 'tap' ? { t, kc: 0x28 } : t === 'combo' ? { t, mods: [0xe0], kc: 0x06 } : t === 'repeat' ? { t, n: 3, k: 1 } : { t, ms: 100 }); saveMacros(mac.list); return renderMacros();
    }
    if (act) {
      const i = +e.target.closest('.step').dataset.i, a = act.dataset.sa;
      if (a === 'del') m.steps.splice(i, 1); else if (a === 'up' && i > 0) [m.steps[i - 1], m.steps[i]] = [m.steps[i], m.steps[i - 1]]; else if (a === 'down' && i < m.steps.length - 1) [m.steps[i + 1], m.steps[i]] = [m.steps[i], m.steps[i + 1]];
      saveMacros(mac.list); return renderMacros();
    }
    if (e.target.closest('#macRec')) { if (mac.rec) return stopRecording(); mac.rec = { last: performance.now(), steps: [] }; return renderMacros(); }
    if (e.target.closest('#macSave')) { stopRecording(); return saveMacrosToDevice(); }
    if (e.target.closest('#macClear')) { if (!(await ask('Makro leeren?', `„${macroName(mac.sel)}“ wird geleert (auf der Tastatur erst nach „Speichern“).`, 'Leeren'))) return; mac.list[mac.sel] = { name: '', steps: [] }; saveMacros(mac.list); return renderMacros(); }
    if (e.target.closest('#macAssign')) { state.cat = 'macros'; state.query = ''; $('#search').value = ''; renderTabs(); renderGrid(); switchView('keys'); toast(`Taste wählen, dann unten M${mac.sel} anklicken – oder M${mac.sel} auf die Taste ziehen`); }
  }));
  box.addEventListener('input', (e) => {
    const m = mac.list[mac.sel], t = e.target;
    if (t.id === 'loopGap') { m.loop = { ...(m.loop || { mode: 'once', gap: 0 }), gap: Number(t.value) }; saveMacros(mac.list); const gv = $('#loopGapV'); if (gv) gv.textContent = t.value + ' ms'; return; }
    if (t.id === 'macName') { m.name = t.value; saveMacros(mac.list); const n = box.querySelector('.mslot.sel .mname'); if (n) n.textContent = m.name || 'Ohne Namen'; return; }
    const st = t.closest('.step'); if (!st) return; const s = m.steps[+st.dataset.i], f = t.dataset.sf; if (!f) return;
    s[f] = f === 'kc' ? Number(t.value) : f === 'ms' ? Number(t.value) || 0 : f === 'n' || f === 'k' ? Math.max(1, Math.min(f === 'n' ? 99 : 20, Number(t.value) || 1)) : t.value; saveMacros(mac.list);
    const r = macroBytes(m), info = $('#macInfo'); if (info) info.textContent = `${r.bytes.length} Bytes${r.skipped.length ? ' · nicht tippbar: ' + r.skipped.join(' ') : ''}`;
  });
  box.addEventListener('change', (e) => {
    const t = e.target, m = mac.list[mac.sel];
    if (t.id === 'macLayout') { mac.layout = t.value; localStorage.setItem('gmmk2.macroLayout', mac.layout); return renderMacros(); }
    if (t.dataset.mod) { const s = m.steps[+t.closest('.step').dataset.i], k = Number(t.dataset.mod); s.mods = (s.mods || []).filter((x) => x !== k); if (t.checked) s.mods.push(k); saveMacros(mac.list); }
    if (t.dataset.sf === 'kc') renderMacros();
  });
}
