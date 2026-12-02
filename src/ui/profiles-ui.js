import { BASE_EFFECT_FIRST, DEFAULT_BASE, EFFECT_GROUPS, RGB_EFFECTS } from '../config.js';
import { syncTray } from './actions.js';
import { icon } from '../icons.js';
import { ACCENTS, POPULAR_APPS, TEMPLATES, isIgnoredApp, makeProfile, matchProfile, normalizeExe } from '../profiles.js';
import { $, N, accentBg, ask, clone, deg, esc, guard, prettyApp, profile, same, saveProf, state, toast } from './core.js';
import { refreshAll, refreshSide, renderStats } from './home.js';
import { pushBrightness, rt } from './integrations-ui.js';
import { refreshKeys, refreshOwner, refreshTestKeys } from './keyboard.js';
import { switchView } from './nav.js';
import { applyRgb, refreshRgb } from './rgb.js';

// ---------- Profile: Engine ----------
export function applyProfile(p, reason = 'Manuell') {
  state.applyChain = state.applyChain.then(guard(async () => {
    state.activeId = p.id; state.reason = reason; N?.setTrayProfile(p.name);
    if (state.via) {
      if (p.rgb) await applyRgb(p.rgb);
      if (rt.dim !== 1) await pushBrightness();
      const target = p.keymap || state.baseKeymap;
      if (target && !same(target, state.keymap)) { await state.via.writeKeymap(target); state.keymap = clone(target); refreshKeys(); refreshTestKeys(); }
      state.keymapOwner = p.keymap ? p.id : null;
    }
    refreshAll();
  }));
  return state.applyChain;
}
export function onForeground(exe) {
  state.fg = exe; if (exe && !isIgnoredApp(exe)) state.lastApp = exe; renderStats(); if (state.view === 'profiles') refreshLastApp();
  if (!state.auto || state.flashing || !state.via || isIgnoredApp(exe)) return;
  clearTimeout(state.defTimer);
  const m = matchProfile(state.profiles, exe);
  if (m) { if (state.activeId !== m.id) applyProfile(m, `Automatisch · ${prettyApp(exe)}`); }
  else state.defTimer = setTimeout(() => { const d = state.profiles.find((p) => p.isDefault); if (state.activeId !== d.id) applyProfile(d, 'Standardprofil – kein Profil-Programm im Vordergrund'); }, 1500);
}
export function setAuto(on) {
  state.auto = on; localStorage.setItem('gmmk2.auto', on ? '1' : '0'); $('#autoToggle').checked = on; $('#autoToggle2').checked = on;
  if (on && state.fg) onForeground(state.fg); toast(on ? 'Automatisches Wechseln an' : 'Automatisches Wechseln aus'); syncTray();
}
/** Nach dem Verbinden: Tastatur ist die Wahrheit für das Standardprofil; Basis-Belegung ermitteln. */
export function syncAfterConnect() {
  const def = state.profiles.find((p) => p.isDefault); def.rgb = clone(state.rgb);
  let base = null; try { base = JSON.parse(localStorage.getItem('gmmk2.basekeymap') || 'null'); } catch { /* neu */ }
  state.keymapOwner = null; state.baseKeymap = null; let active = def;
  if (!base || same(base, state.keymap)) state.baseKeymap = clone(state.keymap);
  else {
    const owner = state.profiles.find((p) => p.keymap && same(p.keymap, state.keymap));
    if (owner) { state.baseKeymap = base; state.keymapOwner = owner.id; active = owner; } else state.baseKeymap = clone(state.keymap);
  }
  localStorage.setItem('gmmk2.basekeymap', JSON.stringify(state.baseKeymap)); saveProf();
  state.activeId = active.id; state.reason = active.isDefault ? 'Standardprofil – gilt, wenn kein anderes Profil passt' : 'Zuletzt aktiv'; N?.setTrayProfile(active.name);
  refreshAll(); if (state.auto && state.fg) onForeground(state.fg);
  if (rt.dim !== 1) pushBrightness();
}

// ---------- Profile: Oberfläche ----------
function appsSummary(p) {
  if (p.isDefault) return 'Wenn kein anderes Profil passt';
  if (!p.apps.length) return 'Noch kein Programm zugeordnet';
  const names = [...new Set(p.apps.map(prettyApp))]; return names.slice(0, 2).join(', ') + (names.length > 2 ? ` +${names.length - 2}` : '');
}
export function renderProfiles() { renderProfList(); renderProfEditor(); }
export function renderProfList() {
  $('#profList').innerHTML = state.profiles.map((p) => `
    <button class="pcard ${p.id === state.selProfile && !state.creating ? 'sel' : ''}" data-pid="${p.id}">
      <canvas data-pid="${p.id}" width="300" height="96"></canvas>
      <div class="row1"><span class="pdot" style="background:${accentBg(p.accent)}">${icon(p.icon, 16)}</span><div><b>${esc(p.name)}</b><small>${esc(appsSummary(p))}</small></div>
      ${p.id === state.activeId ? '<span class="badge">Aktiv</span>' : p.keymap ? '<span class="badge mut">Belegung</span>' : ''}</div></button>`).join('');
}
function effectOptions(sel) {
  return Object.entries(EFFECT_GROUPS).map(([g, name]) => `<optgroup label="${name}">${RGB_EFFECTS.map(([l, grp], id) => (grp === g ? `<option value="${id}" ${id === sel ? 'selected' : ''}>${l}</option>` : '')).join('')}</optgroup>`).join('');
}
function renderProfEditor() {
  const box = $('#profEditor');
  if (state.creating) {
    box.innerHTML = `<div class="card"><div><h3>Neues Profil</h3><p style="margin:0">Mit einer Vorlage starten – alles lässt sich danach ändern.</p></div>
      <div class="tpl-grid">${TEMPLATES.map((t) => `<button class="tpl" data-act="tpl" data-id="${t.id}">${icon(t.icon, 22)}<b>${t.name}</b><small>${t.desc}</small></button>`).join('')}
      <button class="tpl" data-act="tpl" data-id="">${icon('plus', 22)}<b>Leer</b><small>Aktuelles Licht übernehmen</small></button></div>
      <div><button class="btn" data-act="cancelnew">Abbrechen</button></div></div>`; return;
  }
  const p = profile(state.selProfile) || state.profiles[0]; if (!p) return;
  const r = (p.id === state.activeId && state.rgb) ? state.rgb : (p.rgb || state.rgb || { effect: 1, brightness: 200, speed: 128, hue: 140, sat: 255 });
  const active = p.id === state.activeId;
  const bs = r.base || DEFAULT_BASE, baseHtml = r.effect >= BASE_EFFECT_FIRST ? `<div class="basebox ${bs.on ? '' : 'off'}"><div class="bhead"><b>Basislicht</b><label class="switch"><input type="checkbox" data-b="on" ${bs.on ? 'checked' : ''}><span></span></label></div><p class="muted" style="margin:0 0 10px">Die Farbe oben ist die Farbe der Reaktion, das Basislicht leuchtet dauerhaft darunter.</p>
    <div class="two"><label class="slider"><span>Basis-Farbton</span><input type="range" class="hue" data-b="h" min="0" max="255" value="${bs.h}"></label><label class="slider"><span>Basis-Sättigung</span><input type="range" class="sat" data-b="s" min="0" max="255" value="${bs.s}"></label><label class="slider"><span>Basis-Helligkeit</span><input type="range" data-b="v" min="0" max="255" value="${bs.v}"></label></div></div>` : '';
  const appsHtml = p.isDefault ? '<p class="muted" style="margin:0">Das Standardprofil gilt, wenn kein anderes Profil zum Programm im Vordergrund passt. Es wird dauerhaft in der Tastatur gespeichert.</p>' : `
    <div class="apps">${p.apps.length ? p.apps.map((a) => `<span class="app-chip">${esc(prettyApp(a))} <small class="muted">${esc(normalizeExe(a))}.exe</small><button data-act="rmapp" data-app="${esc(a)}" title="Entfernen">${icon('x', 12)}</button></span>`).join('') : '<span class="muted">Noch kein Programm – Profil wird nie automatisch aktiv.</span>'}</div>
    <div class="row"><input type="text" id="appInput" class="grow" placeholder="Programmname, z. B. wow.exe"><button class="btn" data-act="addapp">Hinzufügen</button>
      <select id="popularSel"><option value="">Beliebtes Programm …</option>${POPULAR_APPS.map((a, i) => `<option value="${i}">${a.name}</option>`).join('')}</select>
      ${N ? `<button class="btn" data-act="procs">${icon('monitor', 15)} Laufende Programme</button>` : ''}</div>
    <div id="procBox"></div>`;
  const lastHtml = !p.isDefault && state.lastApp && !p.apps.map(normalizeExe).includes(normalizeExe(state.lastApp)) ? `<div class="lastapp" id="lastApp"><span>Zuletzt benutzt:</span><b>${esc(prettyApp(state.lastApp))}</b><button class="btn sm" data-act="addlast" data-exe="${esc(state.lastApp)}">+ Diesem Profil zuordnen</button></div>` : '';
  box.innerHTML = `<div class="card">
    <div class="ed-top"><span class="pdot" style="background:${accentBg(p.accent)};width:44px;height:44px;border-radius:13px">${icon(p.icon, 22)}</span>
      <input type="text" data-f="name" value="${esc(p.name)}" maxlength="32"><div class="accents">${ACCENTS.map((h) => `<button class="accent ${h === p.accent ? 'on' : ''}" data-act="accent" data-h="${h}" style="background:${accentBg(h)}"></button>`).join('')}</div></div>
    <div class="ed-sec"><h4>Programme</h4>${lastHtml}${appsHtml}</div>
    <div class="ed-sec"><h4>Beleuchtung</h4><div class="two">
      <label class="slider"><span>Effekt</span><select id="edFx" data-f="effect">${effectOptions(r.effect)}</select></label>
      <label class="slider"><span>Helligkeit <b id="edBriV">${Math.round(r.brightness / 2.55)} %</b></span><input type="range" data-f="brightness" min="0" max="255" value="${r.brightness}"></label>
      <label class="slider"><span>Farbton <b id="edHueV">${Math.round(deg(r.hue))}°</b></span><input type="range" class="hue" data-f="hue" min="0" max="255" value="${r.hue}"></label>
      <label class="slider"><span>Sättigung <b id="edSatV">${Math.round(r.sat / 2.55)} %</b></span><input type="range" class="sat" data-f="sat" min="0" max="255" value="${r.sat}"></label>
      <label class="slider"><span>Tempo <b id="edSpdV">${Math.round(r.speed / 2.55)} %</b></span><input type="range" data-f="speed" min="0" max="255" value="${r.speed}"></label>
      <div class="row" style="align-self:end"><button class="btn sm" data-act="grabrgb">Aus Tastatur übernehmen</button></div></div>${baseHtml}</div>
    <div class="ed-sec"><h4>Tastenbelegung</h4>${p.keymap
      ? `<p class="muted" style="margin:0 0 10px">Dieses Profil hat eine eigene Belegung (auch Layer 1 und 2). Beim Aktivieren wird sie auf die Tastatur geschrieben.</p><div class="row"><button class="btn sm" data-act="kmedit">Belegung bearbeiten</button><button class="btn sm" data-act="kmgrab">Aktuelle Belegung übernehmen</button><button class="btn sm danger" data-act="kmremove">Entfernen</button></div>`
      : `<p class="muted" style="margin:0 0 10px">Verwendet die Basis-Belegung. Optional kann dieses Profil eine eigene bekommen, z. B. mit Medientasten für Spiele.</p><button class="btn sm" data-act="kmnew">Eigene Belegung anlegen</button>`}</div>
    <div class="row" style="justify-content:space-between;border-top:1px solid var(--line);padding-top:16px">
      <div class="row"><button class="btn primary" data-act="activate" ${active ? 'disabled' : ''}>${active ? 'Aktiv' : 'Jetzt aktivieren'}</button></div>
      <div class="row"><button class="btn sm" data-act="dup">${icon('copy', 14)} Duplizieren</button>${p.isDefault ? '' : `<button class="btn sm danger" data-act="del">${icon('trash-2', 14)} Löschen</button>`}</div></div></div>`;
}
export function bindProfiles() {
  $('#profNew').onclick = () => { state.creating = true; renderProfiles(); };
  $('#profList').addEventListener('click', (e) => { const c = e.target.closest('.pcard'); if (!c) return; state.selProfile = c.dataset.pid; state.creating = false; renderProfiles(); });
  const ed = $('#profEditor');
  ed.addEventListener('click', guard(async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return; const p = profile(state.selProfile), act = b.dataset.act;
    if (act === 'cancelnew') { state.creating = false; return renderProfiles(); }
    if (act === 'tpl') {
      const t = TEMPLATES.find((x) => x.id === b.dataset.id);
      const np = makeProfile(t ? { name: t.name, icon: t.icon, accent: ACCENTS[state.profiles.length % ACCENTS.length], apps: [...t.apps], rgb: { ...t.rgb } } : { name: 'Neues Profil', accent: ACCENTS[state.profiles.length % ACCENTS.length], rgb: clone(state.rgb) });
      state.profiles.push(np); state.selProfile = np.id; state.creating = false; saveProf(); return renderProfiles();
    }
    if (!p) return;
    if (act === 'accent') { p.accent = +b.dataset.h; saveProf(); return renderProfiles(); }
    if (act === 'rmapp') { p.apps = p.apps.filter((a) => a !== b.dataset.app); saveProf(); return renderProfiles(); }
    if (act === 'addapp') { addApp(p, $('#appInput').value); return; }
    if (act === 'procs') {
      const box = $('#procBox'); box.innerHTML = '<p class="muted">Suche läuft …</p>'; const list = await N.procList();
      const seen = new Set(), items = list.filter((x) => !isIgnoredApp(x.name) && !seen.has(x.name) && seen.add(x.name));
      box.innerHTML = items.length ? `<div class="proclist">${items.map((x) => `<button data-act="pickproc" data-exe="${esc(x.name)}"><span>${esc(prettyApp(x.name))} <span class="muted">${esc(x.name)}.exe</span></span><small>${esc(x.title)}</small></button>`).join('')}</div>` : '<p class="muted">Keine Programme mit Fenster gefunden.</p>'; return;
    }
    if (act === 'pickproc') return addApp(p, b.dataset.exe);
    if (act === 'addlast') return addApp(p, b.dataset.exe);
    if (act === 'grabrgb') { p.rgb = clone(state.rgb); saveProf(); toast('Licht aus der Tastatur übernommen'); return renderProfiles(); }
    if (act === 'activate') return applyProfile(p, 'Manuell');
    if (act === 'dup') { const c = makeProfile({ ...clone(p), id: undefined, name: p.name + ' Kopie', isDefault: false, apps: [] }); c.id = makeProfile().id; state.profiles.push(c); state.selProfile = c.id; saveProf(); return renderProfiles(); }
    if (act === 'del') {
      if (!(await ask('Profil löschen?', `„${p.name}“ wird entfernt.`, 'Löschen'))) return;
      const wasActive = state.activeId === p.id; state.profiles = state.profiles.filter((x) => x.id !== p.id); state.selProfile = 'default'; saveProf();
      if (wasActive) await applyProfile(state.profiles.find((x) => x.isDefault), 'Standardprofil – gilt, wenn kein anderes Profil passt'); return renderProfiles();
    }
    if (act === 'kmnew' || act === 'kmgrab') {
      p.keymap = clone(p.id === state.activeId ? state.keymap : (act === 'kmgrab' ? state.keymap : state.baseKeymap || state.keymap)); saveProf();
      if (p.id === state.activeId) state.keymapOwner = p.id; refreshOwner(); toast('Eigene Belegung gespeichert'); return renderProfiles();
    }
    if (act === 'kmedit') { await applyProfile(p, 'Belegung bearbeiten'); switchView('keys'); return; }
    if (act === 'kmremove') { p.keymap = null; saveProf(); if (p.id === state.activeId) await applyProfile(p, 'Manuell'); return renderProfiles(); }
  }));
  ed.addEventListener('input', (e) => {
    const bf = e.target.dataset.b, p0 = profile(state.selProfile);
    if (bf && p0) {
      p0.rgb = p0.rgb || clone(state.rgb); const b = (p0.rgb.base = p0.rgb.base || { ...DEFAULT_BASE }); b[bf] = bf === 'on' ? e.target.checked : +e.target.value; saveProf();
      if (bf === 'on') e.target.closest('.basebox')?.classList.toggle('off', !b.on);
      if (p0.id === state.activeId && state.via) { clearTimeout(state.baseTimer); state.baseTimer = setTimeout(guard(async () => { state.lastBaseSent = JSON.stringify(b); state.rgb.base = { ...b }; await state.via.baseSet(b); refreshRgb(); }), 300); }
      return;
    }
    const f = e.target.dataset.f, p = profile(state.selProfile); if (!f || !p) return;
    if (f === 'name') { p.name = e.target.value || 'Profil'; saveProf(); renderProfList(); if (p.id === state.activeId) { N?.setTrayProfile(p.name); refreshSide(); } return; }
    p.rgb = p.rgb || clone(state.rgb); p.rgb[f] = +e.target.value; saveProf(); if (f === 'effect') { renderProfEditor(); }
    const lbl = { brightness: ['edBriV', (v) => Math.round(v / 2.55) + ' %'], hue: ['edHueV', (v) => Math.round(deg(v)) + '°'], sat: ['edSatV', (v) => Math.round(v / 2.55) + ' %'], speed: ['edSpdV', (v) => Math.round(v / 2.55) + ' %'] }[f];
    if (lbl) $('#' + lbl[0]).textContent = lbl[1](+e.target.value);
    if (p.id === state.activeId && state.via) { applyRgbDebounced(p.rgb); }
  });
  ed.addEventListener('change', (e) => { if (e.target.id === 'popularSel') { const a = POPULAR_APPS[+e.target.value]; const p = profile(state.selProfile); if (a && p) { a.exes.forEach((x) => { if (!p.apps.map(normalizeExe).includes(x)) p.apps.push(x); }); saveProf(); renderProfiles(); } } });
  ed.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'appInput') addApp(profile(state.selProfile), e.target.value); });
}
let applyRgbTimer;
function applyRgbDebounced(r) { clearTimeout(applyRgbTimer); applyRgbTimer = setTimeout(guard(() => applyRgb(r)), 40); }
function refreshLastApp() { if (state.view === 'profiles' && !state.creating) renderProfEditor(); }
function addApp(p, raw) {
  const e = normalizeExe(raw); if (!e) return toast('Gib einen Programmnamen ein, z. B. wow.exe', true);
  if (p.apps.map(normalizeExe).includes(e)) return toast('Das Programm ist schon zugeordnet.', true);
  const other = state.profiles.find((x) => x.id !== p.id && x.apps.map(normalizeExe).includes(e));
  p.apps.push(e); saveProf(); renderProfiles(); if (other) toast(`Hinweis: „${prettyApp(e)}“ ist auch in „${other.name}“ eingetragen – das erste Profil in der Liste gewinnt.`);
}
