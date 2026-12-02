import { icon } from '../icons.js';
import { composeIndicators, diffEntries, dimFactor, levelColor, loadIntegrations, saveIntegrations } from '../integrations.js';
import { RGB_VALUE } from '../via.js';
import { $, N, esc, fmtFw, guard, state, toast } from './core.js';
import { buildKeyboard, fitAll, refreshCaps } from './keyboard.js';
import { switchView } from './nav.js';

// ---------- Integrationen ----------
export const integ = loadIntegrations();
export const rt = { audio: null, metrics: null, volUntil: 0, testUntil: 0, locked: false, idleSec: 0, dim: 1, prev: new Map(), lastSent: 0, busy: false, gpuOk: true };
export const saveInteg = () => saveIntegrations(integ);

const integNeeds = () => ({ audio: integ.mic.on || integ.vol.on || state.view === 'integrations', metrics: integ.sys.on || state.view === 'integrations', power: integ.idle.on });
export function syncIntegSources() { if (N) N.integrationsNeed(integNeeds()).then((r) => { rt.gpuOk = r?.gpu !== false; }); }

export async function pushBrightness() {
  if (!state.via || !state.rgb) return;
  await state.via.rgbSet(RGB_VALUE.BRIGHTNESS, Math.round(state.rgb.brightness * rt.dim));
}
export const applyDim = guard(async () => {
  const f = dimFactor(integ, { locked: rt.locked, idleSec: rt.idleSec });
  if (f === rt.dim) return; rt.dim = f; await pushBrightness();
});

async function indTick() {
  if (rt.busy || !state.via || state.flashing || (state.mode !== 'live' && state.mode !== 'demo') || (state.fwDevice ?? 0) < 3) return;
  const now = Date.now(), anyOn = integ.mic.on || integ.vol.on || integ.sys.on || now < rt.testUntil;
  if (!anyOn && rt.prev.size === 0) return;
  rt.busy = true;
  try {
    const next = rt.dim === 0 ? new Map() : composeIndicators(integ, { now, metrics: rt.metrics, audio: rt.audio, volUntil: rt.volUntil, testUntil: rt.testUntil, profileId: state.activeId, brightness: state.rgb ? state.rgb.brightness : 255 });
    const entries = diffEntries(rt.prev, next, next.size > 0 && now - rt.lastSent > 1000);
    if (entries.length) { await state.via.setIndicators(entries); rt.lastSent = now; }
    rt.prev = next;
  } catch (e) { /* Verbindung kurz weg – nächster Takt versucht es erneut */ } finally { rt.busy = false; }
}

export function initIntegrations() {
  setInterval(indTick, 120);
  if (!N) return;
  N.onAudio((a) => { const p = rt.audio; if (p && (p.vol !== a.vol || p.mute !== a.mute)) rt.volUntil = Date.now() + 1800; rt.audio = a; updateIntegStatus(); });
  N.onMetrics((m) => { rt.metrics = m; updateIntegStatus(); });
  N.onPowerEvent((e) => { if (e === 'lock-screen' || e === 'suspend') rt.locked = true; else { rt.locked = false; rt.idleSec = 0; } applyDim(); });
  N.onIdle((s) => { rt.idleSec = s; applyDim(); });
  syncIntegSources();
}

const meterColor = (v) => `rgb(${levelColor(v / 100).join(',')})`;
function updateIntegStatus() {
  if (state.view !== 'integrations') return;
  const set = (id, txt) => { const el = $('#' + id); if (el) el.textContent = txt; };
  const a = rt.audio;
  set('micStatus', !N ? 'Nur in der Desktop-App' : !a ? 'Warte auf Daten …' : a.micMute === null ? 'Kein Mikrofon gefunden' : a.micMute ? '🔴 Mikrofon ist stumm' : '🟢 Mikrofon ist aktiv');
  set('volStatus', !N ? 'Nur in der Desktop-App' : !a || a.vol === null ? 'Warte auf Daten …' : a.mute ? `Stumm (Pegel ${a.vol} %)` : `Lautstärke ${a.vol} %`);
  const m = rt.metrics;
  for (const [k, id] of [['cpu', 'Cpu'], ['ram', 'Ram'], ['gpu', 'Gpu']]) {
    const v = m ? m[k] : null, bar = $('#bar' + id), t = $('#val' + id);
    if (t) t.textContent = v == null ? (k === 'gpu' && N ? 'nicht verfügbar' : '–') : v + ' %';
    if (bar) { bar.style.width = (v ?? 0) + '%'; bar.style.background = meterColor(v ?? 0); }
  }
}
export function renderIntegrations() {
  const box = $('#integBox'), live = state.mode === 'live', fwOld = live && (state.fwDevice ?? 0) < 3;
  const sw = (k, on) => `<label class="switch"><input type="checkbox" data-k="${k}" ${on ? 'checked' : ''}><span></span></label>`;
  const opt = (v, cur, label) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${label}</option>`;
  const profOpts = [opt('any', integ.sys.scope, 'Immer')].concat(state.profiles.map((p) => opt(p.id, integ.sys.scope, 'Nur im Profil „' + esc(p.name) + '“'))).join('');
  box.innerHTML = `
    ${fwOld ? `<div class="banner"><span>Für Anzeigen auf einzelnen Tasten ist <b>Firmware v3</b> nötig (Tastatur: ${fmtFw(state.fwDevice)}).</span><button class="btn primary" id="integFw">Zur Firmware</button></div>` : ''}
    ${!N ? '<div class="banner"><span>Audio, Auslastung und Sperr-Erkennung gibt es nur in der installierten Desktop-App.</span></div>' : ''}
    <div class="integ-grid">
      <div class="card integ"><div class="ihead"><div class="iico">${icon('mic', 20)}</div><div><h3>Mikrofon-Stummschaltung</h3><p>Eine Taste leuchtet rot, solange das Mikrofon stumm ist.</p></div>${sw('mic.on', integ.mic.on)}</div>
        <div class="istatus" id="micStatus">–</div>
        <div class="muted">Anzeige-Taste wählen:</div><div class="kb-fit-wrap mini"><div class="kb-fit"><div class="kb ro" id="kbMic"></div></div></div>
        <label class="check"><input type="checkbox" data-k="mic.blink" ${integ.mic.blink ? 'checked' : ''}> Blinkend</label></div>
      <div class="card integ"><div class="ihead"><div class="iico">${icon('volume-2', 20)}</div><div><h3>Lautstärke-Balken</h3><p>Die Zahlenreihe 1–0 zeigt kurz den Pegel, wenn sich die Lautstärke ändert. Stumm: alles rot.</p></div>${sw('vol.on', integ.vol.on)}</div>
        <div class="istatus" id="volStatus">–</div></div>
      <div class="card integ"><div class="ihead"><div class="iico">${icon('gauge', 20)}</div><div><h3>System-Auslastung</h3><p>F1–F4 CPU, F5–F8 Arbeitsspeicher, F9–F12 Grafikkarte (NVIDIA): grün bis rot.</p></div>${sw('sys.on', integ.sys.on)}</div>
        <div class="meters">${[['cpu', 'Cpu', 'CPU'], ['ram', 'Ram', 'RAM'], ['gpu', 'Gpu', 'GPU']].map(([k, id, l]) => `<label class="meter"><span class="mlabel"><input type="checkbox" data-k="sys.${k}" ${integ.sys[k] ? 'checked' : ''}> ${l}</span><span class="mbar"><i id="bar${id}"></i></span><span class="mval" id="val${id}">–</span></label>`).join('')}</div>
        <label class="slider"><span>Anzeigen</span><select data-k="sys.scope">${profOpts}</select></label></div>
      <div class="card integ"><div class="ihead"><div class="iico">${icon('moon', 20)}</div><div><h3>Sperre &amp; Leerlauf</h3><p>Licht dimmen oder ausschalten, wenn der PC gesperrt ist oder du länger nichts tust.</p></div>${sw('idle.on', integ.idle.on)}</div>
        <div class="two">
          <label class="slider"><span>Beim Sperren / Standby</span><select data-k="idle.lockMode">${opt('off', integ.idle.lockMode, 'Licht aus')}${opt('dim', integ.idle.lockMode, 'Dimmen')}${opt('none', integ.idle.lockMode, 'Nichts tun')}</select></label>
          <label class="slider"><span>Nach Leerlauf von</span><select data-k="idle.idleMin">${[[0, 'nie'], [1, '1 Minute'], [5, '5 Minuten'], [10, '10 Minuten'], [15, '15 Minuten'], [30, '30 Minuten'], [60, '1 Stunde']].map(([v, l]) => opt(v, integ.idle.idleMin, l)).join('')}</select></label>
          <label class="slider"><span>Dann</span><select data-k="idle.idleAction">${opt('dim', integ.idle.idleAction, 'Dimmen')}${opt('off', integ.idle.idleAction, 'Licht aus')}</select></label>
          <label class="slider"><span>Dimmstärke <b id="dimVal">${integ.idle.dimPct} %</b></span><input type="range" data-k="idle.dimPct" min="5" max="60" step="5" value="${integ.idle.dimPct}"></label></div></div>
      <div class="card integ"><div class="ihead"><div class="iico">${icon('lightbulb', 20)}</div><div><h3>Tastenlicht-Test &amp; Lock-Anzeigen</h3><p>Zeigt kurz einen Regenbogen auf F-Reihe und Zahlenreihe. <b>Caps Lock</b> leuchtet weiß, wenn aktiv, <b>Num Lock</b> orange, wenn aus – immer, direkt in der Firmware.</p></div></div>
        <button class="btn" id="integTest">Anzeigen testen</button></div>
    </div>`;
  const els = buildKeyboard($('#kbMic'), (i) => { integ.mic.key = i; saveInteg(); mark(); }); const mark = () => els.forEach((e, i) => e.classList.toggle('sel', i === integ.mic.key)); refreshCaps(els); mark();
  $('#integTest').onclick = () => { rt.testUntil = Date.now() + 2500; if ((state.fwDevice ?? 0) < 3) toast('Dafür ist Firmware v3 nötig.', true); };
  $('#integFw')?.addEventListener('click', () => switchView('fw'));
  requestAnimationFrame(fitAll); updateIntegStatus();
}
export function bindIntegrations() {
  const box = $('#integBox');
  box.addEventListener('change', (e) => {
    const k = e.target.dataset.k; if (!k) return; const [g, f] = k.split('.');
    let v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; if (e.target.type !== 'checkbox' && v !== '' && !Number.isNaN(Number(v)) && f !== 'scope') v = Number(v);
    integ[g][f] = v; saveInteg(); syncIntegSources(); applyDim(); updateIntegStatus();
  });
  box.addEventListener('input', (e) => { if (e.target.dataset.k === 'idle.dimPct') { $('#dimVal').textContent = e.target.value + ' %'; } });
}
