import { icon } from '../icons.js';
import { CATEGORIES, describe, isRisky, layerKindNames, layerKinds, searchText } from '../keycodes.js';
import { LAYOUT_KEYS } from '../layout-data.js';
import { KB_H, KB_W } from '../lightsim.js';
import { $, $$, U, ask, clone, defaultAt, esc, guard, hex, profile, saveProf, state, toast, view } from './core.js';
import { mac } from './macros-ui.js';
import { t } from '../i18n.js';

// ---------- Keyboard rendering ----------
export function buildKeyboard(el, onClick) {
  el.style.width = KB_W * U + 'px'; el.style.height = KB_H * U + 'px'; el.innerHTML = '';
  return LAYOUT_KEYS.map(([r, c, x, y, w, h], i) => {
    const k = document.createElement('div'); k.className = 'key';
    Object.assign(k.style, { left: x * U + 'px', top: y * U + 'px', width: w * U - 4 + 'px', height: h * U - 4 + 'px' });
    k.dataset.i = i; k.addEventListener('click', (e) => onClick(i, e)); el.append(k); return k;
  });
}
function fitKb(fitEl) {
  const kb = fitEl.firstElementChild, wrap = fitEl.parentElement, cs = getComputedStyle(wrap);
  const avail = wrap.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); if (avail <= 0) return;
  const s = Math.min(1, avail / (KB_W * U)); kb.style.transform = `scale(${s})`; fitEl.style.width = KB_W * U * s + 'px'; fitEl.style.height = KB_H * U * s + 'px';
}
export const fitAll = () => $$('.kb-fit').forEach(fitKb);
const capFont = (cap) => (cap.length > 7 ? '9.5px' : cap.length > 4 ? '10.5px' : '');

export function refreshKeys() {
  if (!state.keymap) return;
  const L = state.liveLayer ?? state.layer;
  LAYOUT_KEYS.forEach(([r, c], i) => {
    const code = state.keymap[L][r][c], d = describe(code), el = view.keyEls[i], def = defaultAt(L, i);
    el.className = 'key ' + (d.kind || '') + (state.sel === i ? ' sel' : '') + (code !== def && !(code === 0 && def === 0) ? ' changed' : '');
    el.draggable = true; el.textContent = d.cap; el.title = d.title + ' – ' + t('drag to swap'); el.style.fontSize = capFont(d.cap);
  });
  refreshSelBar();
}
export function refreshCaps(els, layer = 0) {
  if (!state.keymap) return;
  LAYOUT_KEYS.forEach(([r, c], i) => { const d = describe(state.keymap[layer][r][c]); els[i].textContent = d.cap; els[i].title = d.title; els[i].style.fontSize = capFont(d.cap); });
}
export const refreshTestKeys = () => { refreshCaps(view.testEls); refreshCaps(view.homeEls); };

export function refreshLayerBar() {
  $('#layerBar').innerHTML = '';
  for (let l = 0; l < state.layers; l++) {
    const b = document.createElement('button'); b.textContent = l === 0 ? t('Layer 0 · Base') : l === 1 ? t('Layer 1 · Fn') : t('Layer {n}', { n: l }); b.className = (l === state.layer ? 'on' : '') + (state.liveLayer === l ? ' live' : '');
    b.onclick = () => { state.layer = l; refreshLayerBar(); refreshKeys(); }; $('#layerBar').append(b);
  }
  if (state.liveLayer != null) { const p = document.createElement('span'); p.className = 'livepill'; p.textContent = t('Fn pressed – showing layer {n}', { n: state.liveLayer }); $('#layerBar').append(p); }
}
export function refreshOwner() {
  const o = state.keymapOwner && profile(state.keymapOwner), box = $('#keyOwner');
  box.hidden = !o; if (o) box.innerHTML = `${icon('layers', 15)} ${t('You are editing the layout of the profile <b>“{name}”</b>. Changes only apply there.', { name: esc(o.name) })}`;
}
export function refreshSelBar() {
  const bar = $('#selBar');
  if (state.sel == null || !state.keymap) { bar.innerHTML = `<span class="muted">${t('No key selected yet – click a key above.')}</span>`; return; }
  const [r, c] = LAYOUT_KEYS[state.sel], code = state.keymap[state.layer][r][c], d = describe(code);
  bar.innerHTML = `<span>${t('Key')} <span class="cap">${esc(d.cap) || t('(empty)')}</span></span><span class="muted">${esc(d.title)} · ${hex(code)} · ${t('Row {r}, column {c}', { r, c })} · ${t('Layer {n}', { n: state.layer })}</span><span class="spacer"></span><span class="muted hint">${t('Tip: drag onto another key or Shift+click to swap')}</span>
    <button class="btn sm" id="bCap">${state.capture ? t('● Press a key … (cancel)') : t('Record key')}</button>
    <button class="btn sm" id="bTrans">${t('Transparent')}</button><button class="btn sm" id="bNone">${t('Clear')}</button><button class="btn sm" id="bDef">${t('Default')}</button>`;
  $('#bCap').onclick = () => { state.capture = !state.capture; refreshSelBar(); };
  $('#bTrans').onclick = () => assign(1); $('#bNone').onclick = () => assign(0); $('#bDef').onclick = () => assign(defaultAt(state.layer, state.sel));
}

export function commitKeymap() {
  if (state.keymapOwner) { const p = profile(state.keymapOwner); if (p) { p.keymap = clone(state.keymap); saveProf(); } }
  else { state.baseKeymap = clone(state.keymap); localStorage.setItem('gmmk2.basekeymap', JSON.stringify(state.baseKeymap)); }
  refreshOwner();
}
// ---------- Undo / redo (key layout) ----------
const undoStack = [], redoStack = [];
function refreshUndoUi() { const u = $('#undoBtn'), r = $('#redoBtn'); if (u) u.disabled = !undoStack.length; if (r) r.disabled = !redoStack.length; }
function record(changes) { undoStack.push(changes); if (undoStack.length > 100) undoStack.shift(); redoStack.length = 0; refreshUndoUi(); }
async function applyChanges(changes) {
  for (const c of changes) { await state.via.setKeycode(c.layer, c.row, c.col, c.code); state.keymap[c.layer][c.row][c.col] = c.code; }
  commitKeymap(); refreshKeys(); refreshTestKeys();
}
export const undo = guard(async () => {
  const ch = undoStack.pop(); if (!ch) return toast(t('Nothing to undo'));
  await applyChanges(ch.map((c) => ({ ...c, code: c.old }))); redoStack.push(ch); refreshUndoUi(); toast(t('Undone'));
});
export const redo = guard(async () => {
  const ch = redoStack.pop(); if (!ch) return toast(t('Nothing to redo'));
  await applyChanges(ch.map((c) => ({ ...c, code: c.next }))); undoStack.push(ch); refreshUndoUi(); toast(t('Redone'));
});
export function bindUndo() {
  $('#undoBtn').onclick = undo; $('#redoBtn').onclick = redo; refreshUndoUi();
  window.addEventListener('keydown', (e) => {
    if (state.view !== 'keys' || !(e.ctrlKey || e.metaKey) || e.target.closest?.('input, textarea, select')) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
  });
}

export const assign = guard(async (code) => {
  if (state.sel == null) return toast(t('Select a key first.'), true);
  if (isRisky(code) && !(await ask(t('Caution'), code === 0x7c00 ? t('This key puts the keyboard into flash mode (bootloader). Assign it anyway?') : t('This key erases all settings when pressed. Assign it anyway?'), t('Assign')))) return;
  const [r, c] = LAYOUT_KEYS[state.sel], old = state.keymap[state.layer][r][c];
  await state.via.setKeycode(state.layer, r, c, code); state.keymap[state.layer][r][c] = code;
  if (old !== code) record([{ layer: state.layer, row: r, col: c, old, next: code }]);
  commitKeymap(); refreshKeys(); refreshTestKeys();
});
export function selectKey(i, e) {
  if (e?.shiftKey && state.sel != null && state.sel !== i) return swapKeys(state.sel, i);
  state.sel = i; state.capture = false; refreshKeys();
}
const swapKeys = guard(async (a, b) => {
  const [ra, ca] = LAYOUT_KEYS[a], [rb, cb] = LAYOUT_KEYS[b], km = state.keymap[state.layer], codeA = km[ra][ca], codeB = km[rb][cb];
  await state.via.setKeycode(state.layer, ra, ca, codeB); km[ra][ca] = codeB;
  await state.via.setKeycode(state.layer, rb, cb, codeA); km[rb][cb] = codeA;
  record([{ layer: state.layer, row: ra, col: ca, old: codeA, next: codeB }, { layer: state.layer, row: rb, col: cb, old: codeB, next: codeA }]);
  state.sel = b; commitKeymap(); refreshKeys(); refreshTestKeys(); toast(t('Swapped: {a} ⇄ {b}', { a: describe(codeA).cap || t('(empty)'), b: describe(codeB).cap || t('(empty)') }));
});
const dropCode = guard(async (i, code) => {
  const [r, c] = LAYOUT_KEYS[i];
  if (isRisky(code) && !(await ask(t('Caution'), t('This function starts the bootloader or erases settings. Assign it anyway?'), t('Assign')))) return;
  const old = state.keymap[state.layer][r][c];
  await state.via.setKeycode(state.layer, r, c, code); state.keymap[state.layer][r][c] = code; state.sel = i;
  if (old !== code) record([{ layer: state.layer, row: r, col: c, old, next: code }]);
  commitKeymap(); refreshKeys(); refreshTestKeys();
});
export function bindDragDrop() {
  const kb = $('#kbKeys'); let over = null; const clearOver = () => { over?.classList.remove('dragover'); over = null; };
  kb.addEventListener('dragstart', (e) => { const k = e.target.closest('.key'); if (!k) return; e.dataTransfer.setData('text/plain', 'key:' + k.dataset.i); e.dataTransfer.effectAllowed = 'move'; k.classList.add('dragging'); });
  kb.addEventListener('dragend', (e) => { e.target.closest?.('.key')?.classList.remove('dragging'); clearOver(); });
  kb.addEventListener('dragover', (e) => { const k = e.target.closest('.key'); if (!k) return; e.preventDefault(); if (k !== over) { clearOver(); over = k; k.classList.add('dragover'); } });
  kb.addEventListener('drop', (e) => {
    const k = e.target.closest('.key'); clearOver(); if (!k) return; e.preventDefault();
    const [kind, val] = (e.dataTransfer.getData('text/plain') || '').split(':'), i = +k.dataset.i;
    if (kind === 'key' && +val !== i) swapKeys(+val, i); else if (kind === 'code') dropCode(i, +val);
  });
}

// ---------- Picker panel ----------
export function renderTabs() {
  const tabs = $('#catTabs'); tabs.innerHTML = '';
  for (const c of CATEGORIES) {
    const b = document.createElement('button'); b.textContent = c.name; b.className = c.id === state.cat && !state.query ? 'on' : '';
    b.onclick = () => { state.cat = c.id; state.query = ''; $('#search').value = ''; renderTabs(); renderGrid(); }; tabs.append(b);
  }
}
export function renderGrid() {
  const grid = $('#codeGrid'); grid.innerHTML = ''; let codes;
  if (state.query) {
    const q = state.query.toLowerCase(), seen = new Set(); codes = [];
    for (const cat of CATEGORIES) for (const c of cat.codes) { if (seen.has(c)) continue; if (searchText(c).includes(q)) { seen.add(c); codes.push(c); } }
  } else codes = CATEGORIES.find((c) => c.id === state.cat).codes;
  for (const code of codes) {
    const d = describe(code), b = document.createElement('button'); b.className = 'code'; b.title = d.title;
    const mi = code - 0x7700, small = mi >= 0 && mi < 16 ? (mac.list[mi]?.name || t('Macro {n}', { n: mi })) : d.title.replace(/ \(.*\)$/, '').slice(0, 22);
    b.innerHTML = `<b>${esc(d.cap) || '∅'}</b><small>${esc(small)}</small>`;
    b.onclick = () => assign(code); b.draggable = true; b.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', 'code:' + code); e.dataTransfer.effectAllowed = 'copy'; }); grid.append(b);
  }
  if (!codes.length) grid.innerHTML = `<div class="empty">${t('Nothing found.')}</div>`;
}
export function renderAdvanced() {
  const keys = CATEGORIES.filter((c) => ['letters', 'numbers', 'edit', 'fkeys', 'numpad'].includes(c.id)).flatMap((c) => c.codes);
  const keyOpts = keys.map((c) => `<option value="${c}">${esc(describe(c).cap)} – ${esc(describe(c).title.replace(/ \(.*\)$/, ''))}</option>`).join('');
  const layerOpts = Array.from({ length: state.layers }, (_, l) => `<option value="${l}">${t('Layer {n}', { n: l })}</option>`).join('');
  const kindOpts = Object.entries(layerKindNames).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  $('#advBody').innerHTML = `
    <fieldset><legend>${t('Key + modifier')}</legend><select id="aKey">${keyOpts}</select>
      <label><input type="checkbox" class="aMod" value="1"> ${t('Ctrl')}</label><label><input type="checkbox" class="aMod" value="2"> Shift</label>
      <label><input type="checkbox" class="aMod" value="4"> Alt</label><label><input type="checkbox" class="aMod" value="8"> ${t('Win')}</label>
      <label><input type="checkbox" id="aRight"> ${t('right side')}</label><button class="btn sm" id="aCombo">${t('Combination')}</button><button class="btn sm" id="aMT">${t('Tap / hold')}</button></fieldset>
    <fieldset><legend>${t('Tap + hold layer')}</legend><select id="aLTKey">${keyOpts}</select><select id="aLTLayer">${layerOpts}</select><button class="btn sm" id="aLT">${t('Assign')}</button></fieldset>
    <fieldset><legend>${t('Layer function')}</legend><select id="aLKind">${kindOpts}</select><select id="aLLayer">${layerOpts}</select><button class="btn sm" id="aL">${t('Assign')}</button></fieldset>
    <fieldset><legend>${t('Hex code')}</legend><input type="text" id="aHex" placeholder="0x0004" size="8"><button class="btn sm" id="aHexGo">${t('Assign')}</button></fieldset>`;
  const mods = () => $$('.aMod:checked').reduce((a, c) => a | +c.value, 0) | ($('#aRight').checked ? 0x10 : 0);
  $('#aCombo').onclick = () => { const m = mods(); if (!m) return toast(t('Select at least one modifier.'), true); assign((m << 8) | +$('#aKey').value); };
  $('#aMT').onclick = () => { const m = mods(); if (!m) return toast(t('Select at least one modifier.'), true); assign(0x2000 | (m << 8) | +$('#aKey').value); };
  $('#aLT').onclick = () => assign(0x4000 | (+$('#aLTLayer').value << 8) | +$('#aLTKey').value);
  $('#aL').onclick = () => assign(layerKinds[$('#aLKind').value] + +$('#aLLayer').value);
  $('#aHexGo').onclick = () => { const v = parseInt($('#aHex').value, 16); if (Number.isNaN(v) || v < 0 || v > 0xffff) return toast(t('Invalid hex code.'), true); assign(v); };
}
