import test from 'node:test';
import assert from 'node:assert/strict';
import { Via } from '../src/via.js';
import { SimulatedKeyboard } from '../src/simulator.js';
import { defaultPerKey, hexTo565, rgb565ToHex, packMap, unpackMap, normalizePerKey, PK_POSITIONS, keyColor } from '../src/perkey.js';
import { describe } from '../src/keycodes.js';
import { lightHSV } from '../src/lightsim.js';

test('Farbe: RGB565 hin und zurück (Näherung)', () => {
  assert.equal(hexTo565('#ffffff'), 0xffff); assert.equal(rgb565ToHex(0xffff), '#ffffff'); assert.equal(hexTo565('#000000'), 0);
  const back = rgb565ToHex(hexTo565('#3b82f6')); assert.ok(Math.abs(parseInt(back.slice(1, 3), 16) - 0x3b) <= 8);
});
test('Karte: packen/entpacken ist verlustfrei', () => {
  const map = Array.from({ length: PK_POSITIONS }, (_, i) => (i * 5 + 3) & 7);
  assert.deepEqual(unpackMap(packMap(map)), map);
  assert.equal(packMap(new Array(PK_POSITIONS).fill(7)).every((b) => b === 255), true);
});
test('normalizePerKey repariert kaputte Daten', () => {
  const pk = normalizePerKey({ pal: ['#12345g', '#ABCDEF'], map: [9, 'x', 3] });
  assert.equal(pk.pal.length, 8); assert.equal(pk.pal[1], '#abcdef'); assert.equal(pk.map.length, PK_POSITIONS); assert.equal(pk.map[0], 1); assert.equal(pk.map[2], 3);
  assert.deepEqual(normalizePerKey(null), defaultPerKey());
});
test('Firmware: Farben schreiben und zurücklesen (Simulator)', async () => {
  const via = new Via(new SimulatedKeyboard()); const pk = defaultPerKey(); pk.map[5] = 4; pk.map[111] = 7; pk.pal[4] = '#00ff00';
  await via.perKeySet(pk, { save: true }); const r = await via.perKeyGet();
  assert.equal(r.on, true); assert.equal(r.pk.map[5], 4); assert.equal(r.pk.map[111], 7); assert.equal(r.pk.pal[4], '#00ff00');
});
test('Aktionstasten: Meldung der Tastatur kommt an', async () => {
  const sim = new SimulatedKeyboard(), via = new Via(sim), got = []; via.onAction((n, p) => got.push([n, p]));
  sim.fireAction(3, true); sim.fireAction(3, false); assert.deepEqual(got, [[3, true], [3, false]]);
});
test('Keycodes: Aktionstasten heißen PX1…', () => { assert.equal(describe(0x7e40).cap, 'PX1'); assert.equal(describe(0x7e4f).cap, 'PX16'); });
test('Vorschau: Eigene Farben zeigen die Palettenfarbe', () => {
  const pk = defaultPerKey(); pk.pal[0] = '#ff0000'; const [h, s, v] = lightHSV({ effect: 57, brightness: 255, speed: 100, hue: 0, sat: 255, perKey: pk }, 0, 0.5, 0.5, 0);
  assert.ok(h < 1 || h > 359); assert.ok(s > 0.99 && v > 0.99); assert.equal(keyColor(pk, 0), '#ff0000');
});
