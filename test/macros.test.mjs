import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeText, encodeSteps, decodeBytes, splitMacros, joinMacros, usedBytes, KC, cfgToByte, byteToCfg, loadMacros } from '../src/macros.js';
import { Via } from '../src/via.js';
import { SimulatedKeyboard } from '../src/simulator.js';

const S = (a) => String.fromCharCode(...a);
test('identical characters are stored as a single byte', () => {
  const r = encodeText('Hallo, Welt 42.', 'de'); // 'Welt' contains no y/z
  assert.equal(S(r.bytes), 'Hallo, Welt 42.'); assert.deepEqual(r.skipped, []);
});
test('y and z are swapped in the German layout', () => {
  assert.deepEqual(encodeText('y', 'de').bytes, [1, 1, 0x1d]); assert.deepEqual(encodeText('z', 'de').bytes, [1, 1, 0x1c]);
  assert.deepEqual(encodeText('Z', 'de').bytes, [1, 2, KC.SHIFT, 1, 1, 0x1c, 1, 3, KC.SHIFT]);
});
test('Umlauts, ß and special characters: correct keys and modifiers', () => {
  assert.deepEqual(encodeText('ö', 'de').bytes, [1, 1, 0x33]);
  assert.deepEqual(encodeText('?', 'de').bytes, [1, 2, KC.SHIFT, 1, 1, 0x2d, 1, 3, KC.SHIFT]);
  assert.deepEqual(encodeText('@', 'de').bytes, [1, 2, KC.ALTGR, 1, 1, 0x14, 1, 3, KC.ALTGR]);
  assert.deepEqual(encodeText('€', 'de').bytes, [1, 2, KC.ALTGR, 1, 1, 0x08, 1, 3, KC.ALTGR]);
  assert.deepEqual(encodeText('"', 'de').bytes, [1, 2, KC.SHIFT, 1, 1, 0x1f, 1, 3, KC.SHIFT]);
});
test('Dead keys get a space so that they appear', () => { assert.deepEqual(encodeText('^', 'de').bytes, [1, 1, 0x35, 1, 1, KC.SPACE]); });
test('Line break and tab become keys; unknown characters are reported', () => {
  assert.deepEqual(encodeText('\n', 'de').bytes, [1, 1, KC.ENTER]); assert.deepEqual(encodeText('\t', 'de').bytes, [1, 1, KC.TAB]);
  assert.deepEqual(encodeText('a☃b', 'de').skipped, ['☃']);
});
test('US layout: everything as an ASCII byte', () => { assert.equal(S(encodeText('Hey! zy?', 'us').bytes), 'Hey! zy?'); });
test('Combination: press modifiers, tap key, release in reverse order', () => {
  assert.deepEqual(encodeSteps([{ t: 'combo', mods: [KC.CTRL, KC.SHIFT], kc: 0x06 }]).bytes, [1, 2, KC.CTRL, 1, 2, KC.SHIFT, 1, 1, 0x06, 1, 3, KC.SHIFT, 1, 3, KC.CTRL]);
});
test('Pause is written as digits terminated with |', () => { assert.deepEqual(encodeSteps([{ t: 'delay', ms: 250 }]).bytes, [1, 4, 0x32, 0x35, 0x30, 0x7c]); });
test('Steps -> bytes -> steps (round trip)', () => {
  const steps = [{ t: 'text', v: 'Hi ' }, { t: 'tap', kc: KC.ENTER }, { t: 'delay', ms: 100 }, { t: 'down', kc: 0xe1 }, { t: 'up', kc: 0xe1 }, { t: 'text', v: 'x' }];
  assert.deepEqual(decodeBytes(encodeSteps(steps).bytes), steps);
});
test('Macro memory: split, join, space requirement', () => {
  const macros = [[65, 66], [], [67]]; const buf = joinMacros(macros, 20);
  assert.equal(buf.length, 20); assert.deepEqual([...buf.slice(0, 6)], [65, 66, 0, 0, 67, 0]);
  assert.deepEqual(splitMacros(buf, 4), [[65, 66], [], [67], []]); assert.equal(usedBytes(macros), 6);
  assert.throws(() => joinMacros([new Array(30).fill(65)], 20), /only 20 are available/);
});
test('Reading/writing macros over the protocol (simulator)', async () => {
  const sim = new SimulatedKeyboard(), via = new Via(sim);
  assert.equal(await via.macroCount(), 16); const size = await via.macroBufferSize(); assert.equal(size, 225);
  const bytes = joinMacros([encodeSteps([{ t: 'text', v: 'Hallo' }, { t: 'tap', kc: KC.ENTER }]).bytes], size);
  await via.writeMacroBuffer(bytes); const back = await via.readMacroBuffer(size);
  assert.deepEqual([...back], [...bytes]); assert.equal(S(splitMacros(back, 16)[0].slice(0, 5)), 'Hallo');
});

test('Repeat: the next k steps are written out n times', () => {
  const steps = [{ t: 'tap', kc: KC.ENTER }, { t: 'repeat', n: 3, k: 2 }, { t: 'text', v: 'a' }, { t: 'delay', ms: 50 }, { t: 'text', v: 'b' }];
  const one = [1, 1, KC.ENTER], inner = [97, 1, 4, 0x35, 0x30, 0x7c], expect = [...one, ...inner, ...inner, ...inner, 98];
  assert.deepEqual(encodeSteps(steps).bytes, expect);
});
test('Repeat: limits and nested repeats', () => {
  assert.deepEqual(encodeSteps([{ t: 'repeat', n: 0, k: 0 }, { t: 'text', v: 'x' }]).bytes, [120], 'n and k are at least 1');
  const nested = encodeSteps([{ t: 'repeat', n: 2, k: 2 }, { t: 'repeat', n: 5, k: 1 }, { t: 'text', v: 'y' }]).bytes;
  assert.deepEqual(nested, [1, 1, 29, 1, 1, 29], 'nested repeat is ignored, the rest runs twice (y = key Z in the German layout)');
  assert.equal(encodeSteps([{ t: 'repeat', n: 99, k: 1 }, { t: 'text', v: 'a' }]).bytes.length, 99);
});
test('Playback setting: mode and pause as one byte', () => {
  assert.equal(cfgToByte({ mode: 'once', gap: 0 }), 0); assert.equal(cfgToByte({ mode: 'hold', gap: 0 }), 1); assert.equal(cfgToByte({ mode: 'toggle', gap: 250 }), 2 | (5 << 2));
  assert.deepEqual(byteToCfg(2 | (5 << 2)), { mode: 'toggle', gap: 250 }); assert.deepEqual(byteToCfg(3), { mode: 'once', gap: 0 }, 'invalid mode 3 = once');
  assert.equal(cfgToByte({ mode: 'hold', gap: 99999 }) >> 2, 63, 'pause is limited to 3150 ms'); assert.equal(cfgToByte(null), 0);
  for (const mode of ['once', 'hold', 'toggle']) for (const gap of [0, 50, 1000, 3150]) assert.deepEqual(byteToCfg(cfgToByte({ mode, gap })), { mode, gap });
});
test('Reading and writing the playback setting over the protocol (simulator)', async () => {
  const sim = new SimulatedKeyboard(), via = new Via(sim);
  assert.deepEqual(await via.macroLoopGet(), new Array(16).fill(0));
  const cfg = new Array(16).fill(0); cfg[2] = cfgToByte({ mode: 'hold', gap: 100 }); cfg[15] = cfgToByte({ mode: 'toggle', gap: 3150 });
  await via.macroLoopSet(cfg); assert.deepEqual(await via.macroLoopGet(), cfg);
});
test('stored macros get the playback “once” by default', () => {
  const mem = new Map(), st = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.deepEqual(loadMacros(3, st)[1].loop, { mode: 'once', gap: 0 });
});
