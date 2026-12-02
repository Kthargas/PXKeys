import test from 'node:test';
import assert from 'node:assert/strict';
import { composeIndicators, diffEntries, dimFactor, levelColor, DEFAULTS, F_ROW, NUM_ROW, DARK, loadIntegrations } from '../src/integrations.js';
import { Via } from '../src/via.js';
import { SimulatedKeyboard } from '../src/simulator.js';
import { LAYOUT_KEYS } from '../src/layout-data.js';

const near = (a, b, msg) => assert.ok(a && a.every((v, i) => Math.abs(v - b[i]) <= 2), `${msg || ''} ${JSON.stringify(a)} != ${JSON.stringify(b)}`);
const cfg = (patch = {}) => { const c = JSON.parse(JSON.stringify(DEFAULTS)); for (const k of Object.keys(patch)) Object.assign(c[k], patch[k]); return c; };
const ctx = (p = {}) => ({ now: 1000, metrics: null, audio: null, volUntil: 0, testUntil: 0, profileId: 'default', brightness: 255, ...p });

test('Tasten-Indizes für F-Reihe und Zahlenreihe sind gefunden', () => {
  assert.equal(F_ROW.length, 12); assert.equal(NUM_ROW.length, 10);
  assert.ok([...F_ROW, ...NUM_ROW].every((i) => i >= 0 && i < LAYOUT_KEYS.length));
});
test('alles aus = keine Anzeige', () => { assert.equal(composeIndicators(cfg(), ctx({ audio: { vol: 50, mute: false, micMute: true }, metrics: { cpu: 90, ram: 50, gpu: 10 }, volUntil: 9999 })).size, 0); });
test('Mikrofon stumm -> Taste rot, sonst nichts', () => {
  const c = cfg({ mic: { on: true, key: 13, blink: false } });
  near(composeIndicators(c, ctx({ audio: { vol: 1, mute: false, micMute: true } })).get(13), [255, 0, 0]);
  assert.equal(composeIndicators(c, ctx({ audio: { vol: 1, mute: false, micMute: false } })).size, 0);
  assert.equal(composeIndicators(c, ctx({ audio: { vol: 1, mute: false, micMute: null } })).size, 0);
});
test('Mikrofon blinkt im 500-ms-Takt', () => {
  const c = cfg({ mic: { on: true, key: 13, blink: true } }), a = { vol: 1, mute: false, micMute: true };
  near(composeIndicators(c, ctx({ now: 100, audio: a })).get(13), [255, 0, 0]);
  near(composeIndicators(c, ctx({ now: 600, audio: a })).get(13), [70, 0, 0]);
});
test('Lautstärke: Balken nur während der Anzeigedauer, stumm = rot', () => {
  const c = cfg({ vol: { on: true } });
  assert.equal(composeIndicators(c, ctx({ audio: { vol: 50, mute: false }, volUntil: 500 })).size, 0);
  const m = composeIndicators(c, ctx({ audio: { vol: 50, mute: false }, volUntil: 5000 }));
  assert.equal(m.size, 10); const lit = NUM_ROW.filter((i) => m.get(i) !== DARK && m.get(i)[1] > 5 || m.get(i)[0] > 5); assert.ok(lit.length >= 5);
  const darkCount = NUM_ROW.filter((i) => m.get(i) === DARK).length; assert.equal(darkCount, 5);
  const mu = composeIndicators(c, ctx({ audio: { vol: 50, mute: true }, volUntil: 5000 })); assert.ok(NUM_ROW.every((i) => mu.get(i)[0] > 100 && mu.get(i)[1] < 10));
});
test('Auslastung: Segmente, Farbe und Geltungsbereich', () => {
  const c = cfg({ sys: { on: true } }), m = { cpu: 100, ram: 0, gpu: null };
  const r = composeIndicators(c, ctx({ metrics: m }));
  assert.ok(F_ROW.slice(0, 4).every((i) => r.get(i)[0] > 200 && r.get(i)[1] < 50), 'CPU 100% rot');
  assert.ok(F_ROW.slice(4, 8).every((i) => r.get(i) === DARK), 'RAM 0% dunkel');
  assert.ok(F_ROW.slice(8).every((i) => !r.has(i)), 'GPU ohne Wert wird übersprungen');
  assert.equal(composeIndicators(cfg({ sys: { on: true, scope: 'wow' } }), ctx({ metrics: m, profileId: 'default' })).size, 0);
  assert.ok(composeIndicators(cfg({ sys: { on: true, scope: 'wow' } }), ctx({ metrics: m, profileId: 'wow' })).size > 0);
});
test('Ebenen: Lautstärke überdeckt Auslastung, Mikrofon überdeckt beides', () => {
  const c = cfg({ sys: { on: true }, vol: { on: true }, mic: { on: true, key: F_ROW[0], blink: false } });
  const r = composeIndicators(c, ctx({ metrics: { cpu: 0, ram: 0, gpu: 0 }, audio: { vol: 0, mute: false, micMute: true } }));
  near(r.get(F_ROW[0]), [255, 0, 0]);
});
test('Helligkeit skaliert Farben, aber nicht unter 35 %', () => {
  const c = cfg({ mic: { on: true, key: 13, blink: false } }), a = { micMute: true };
  assert.deepEqual(composeIndicators(c, ctx({ audio: a, brightness: 0 })).get(13), [89, 1, 1]);
});
test('Differenzen: nur Änderungen, Auffrischung sendet alles, Entfernen schaltet aus', () => {
  const a = new Map([[1, [255, 0, 0]], [2, [0, 255, 0]]]), b = new Map([[1, [255, 0, 0]], [3, [0, 0, 255]]]);
  const d = diffEntries(a, b); assert.equal(d.length, 2);
  assert.ok(d.find((e) => e.r === 0 && e.g === 0 && e.b === 0), 'Taste 2 wird freigegeben'); assert.ok(d.find((e) => e.b === 255));
  assert.equal(diffEntries(b, b).length, 0); assert.equal(diffEntries(b, b, true).length, 2);
});
test('Sparmodus: Sperre, Leerlauf, Aus', () => {
  const c = cfg({ idle: { on: true, lockMode: 'off', idleMin: 10, idleAction: 'dim', dimPct: 20 } });
  assert.equal(dimFactor(c, { locked: false, idleSec: 0 }), 1); assert.equal(dimFactor(c, { locked: true, idleSec: 0 }), 0);
  assert.equal(dimFactor(c, { locked: false, idleSec: 599 }), 1); assert.equal(dimFactor(c, { locked: false, idleSec: 600 }), 0.2);
  assert.equal(dimFactor(cfg(), { locked: true, idleSec: 9999 }), 1, 'aus = nie');
});
test('Farbverlauf grün -> rot', () => { assert.deepEqual(levelColor(0), [0, 255, 0]); assert.deepEqual(levelColor(1), [255, 0, 0]); });
test('Firmware-Protokoll: Anzeigen setzen, ändern, löschen (Simulator)', async () => {
  const sim = new SimulatedKeyboard(), via = new Via(sim);
  await via.setIndicators([{ row: 0, col: 3, r: 255, g: 0, b: 0 }, { row: 4, col: 6, r: 0, g: 255, b: 0 }]);
  assert.deepEqual(sim.indicators.get('0,3'), [255, 0, 0]); assert.equal(sim.indicators.size, 2);
  await via.setIndicators([{ row: 0, col: 3, r: 0, g: 0, b: 0 }]); assert.equal(sim.indicators.size, 1);
  await via.setIndicators(Array.from({ length: 13 }, (_, i) => ({ row: 1, col: i % 8, r: 9, g: 9, b: 9 }))); assert.ok(sim.indicators.size >= 8);
  await via.clearIndicators(); assert.equal(sim.indicators.size, 0);
  assert.equal(await via.firmwareVersion(), 7);
});
test('Zeile 0/Spalte 0 (Esc) wird von der Paket-Auffüllung nicht gelöscht', async () => {
  const sim = new SimulatedKeyboard(), via = new Via(sim);
  await via.setIndicators([{ row: 0, col: 0, r: 255, g: 0, b: 0 }, { row: 1, col: 1, r: 0, g: 255, b: 0 }]);
  assert.deepEqual(sim.indicators.get('0,0'), [255, 0, 0]); assert.equal(sim.indicators.size, 2);
  await via.setIndicators(Array.from({ length: 7 }, (_, i) => ({ row: 5, col: i, r: 9, g: 9, b: 9 })));
  assert.deepEqual(sim.indicators.get('0,0'), [255, 0, 0], 'auch nach einem zweiten, kürzeren Paket');
});
test('Basislicht: setzen und zurücklesen', async () => {
  const sim = new SimulatedKeyboard(), via = new Via(sim);
  assert.deepEqual(await via.baseGet(), { on: false, h: 170, s: 255, v: 90 });
  await via.baseSet({ on: true, h: 12, s: 200, v: 77 }); assert.deepEqual(await via.baseGet(), { on: true, h: 12, s: 200, v: 77 });
  await via.baseSet({ on: false, h: 12, s: 200, v: 77 }); assert.equal((await via.baseGet()).on, false);
});
test('Speichern/Laden der Einstellungen mit Standardwerten', () => {
  const mem = new Map(), st = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.equal(loadIntegrations(st).mic.key, 13); st.setItem('gmmk2.integrations', JSON.stringify({ mic: { on: true } }));
  const l = loadIntegrations(st); assert.equal(l.mic.on, true); assert.equal(l.mic.key, 13); assert.equal(l.sys.cpu, true);
});
