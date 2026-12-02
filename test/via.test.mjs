import test from 'node:test';
import assert from 'node:assert/strict';
import { Via, RGB_VALUE } from '../src/via.js';
import { SimulatedKeyboard } from '../src/simulator.js';
import { DEFAULT_KEYMAP } from '../src/default-keymap.js';
import { LAYOUT_KEYS, MATRIX_ROWS, MATRIX_COLS } from '../src/layout-data.js';
import { describe } from '../src/keycodes.js';

const mk = () => { const sim = new SimulatedKeyboard(); return { sim, via: new Via(sim) }; };

test('Protokoll & Layer', async () => {
  const { via } = mk();
  assert.equal(await via.protocolVersion(), 12);
  assert.equal(await via.layerCount(), 3);
});
test('Keymap lesen entspricht der Firmware-Vorlage', async () => {
  const { via } = mk(); const km = await via.readKeymap(3);
  assert.equal(km.length, 3); assert.equal(km[0].length, MATRIX_ROWS); assert.equal(km[0][0].length, MATRIX_COLS);
  LAYOUT_KEYS.forEach(([r, c], i) => assert.equal(km[0][r][c], DEFAULT_KEYMAP[0][i]));
  const esc = LAYOUT_KEYS.findIndex(([r, c]) => r === 0 && c === 0);
  assert.equal(describe(km[0][0][0]).cap, 'Esc `');
  assert.equal(esc, 0);
});
test('Keycode setzen + Buffer schreiben/lesen', async () => {
  const { via } = mk();
  await via.setKeycode(0, 2, 3, 0x0004); assert.equal((await via.readKeymap(3))[0][2][3], 4);
  const km = await via.readKeymap(3); km[1][5][1] = 0x7843; await via.writeKeymap(km);
  assert.equal((await via.readKeymap(3))[1][5][1], 0x7843);
});
test('RGB lesen/schreiben', async () => {
  const { via } = mk();
  await via.rgbSet(RGB_VALUE.EFFECT, 7); await via.rgbSet(RGB_VALUE.COLOR, 10, 200);
  const r = await via.rgbGet(); assert.equal(r.effect, 7); assert.equal(r.hue, 10); assert.equal(r.sat, 200);
});
test('Matrix-Zustand', async () => {
  const { via, sim } = mk(); sim.press(4, 2, true); sim.press(13, 7, true);
  const m = await via.matrixState(); assert.equal(m[4], 1 << 2); assert.equal(m[13], 1 << 7); assert.equal(m[0], 0);
});
test('Keycode-Beschreibung', () => {
  assert.equal(describe(0x5221).title, 'Layer halten: Layer 1');
  assert.equal(describe(0x0204).cap, 'Shift+A');
  assert.match(describe(0x1234).title, /Shift|Strg|Alt|Win|\+/);
});
