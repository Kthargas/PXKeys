import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeText, encodeSteps, decodeBytes, splitMacros, joinMacros, usedBytes, KC, cfgToByte, byteToCfg, loadMacros } from '../src/macros.js';
import { Via } from '../src/via.js';
import { SimulatedKeyboard } from '../src/simulator.js';

const S = (a) => String.fromCharCode(...a);
test('gleiche Zeichen werden als einzelnes Byte gespeichert', () => {
  const r = encodeText('Hallo, Welt 42.', 'de'); // Welt enthält kein y/z
  assert.equal(S(r.bytes), 'Hallo, Welt 42.'); assert.deepEqual(r.skipped, []);
});
test('y und z sind im deutschen Layout vertauscht', () => {
  assert.deepEqual(encodeText('y', 'de').bytes, [1, 1, 0x1d]); assert.deepEqual(encodeText('z', 'de').bytes, [1, 1, 0x1c]);
  assert.deepEqual(encodeText('Z', 'de').bytes, [1, 2, KC.SHIFT, 1, 1, 0x1c, 1, 3, KC.SHIFT]);
});
test('Umlaute, ß und Sonderzeichen: richtige Tasten und Modifikatoren', () => {
  assert.deepEqual(encodeText('ö', 'de').bytes, [1, 1, 0x33]);
  assert.deepEqual(encodeText('?', 'de').bytes, [1, 2, KC.SHIFT, 1, 1, 0x2d, 1, 3, KC.SHIFT]);
  assert.deepEqual(encodeText('@', 'de').bytes, [1, 2, KC.ALTGR, 1, 1, 0x14, 1, 3, KC.ALTGR]);
  assert.deepEqual(encodeText('€', 'de').bytes, [1, 2, KC.ALTGR, 1, 1, 0x08, 1, 3, KC.ALTGR]);
  assert.deepEqual(encodeText('"', 'de').bytes, [1, 2, KC.SHIFT, 1, 1, 0x1f, 1, 3, KC.SHIFT]);
});
test('Totzeichen bekommen ein Leerzeichen, damit sie erscheinen', () => { assert.deepEqual(encodeText('^', 'de').bytes, [1, 1, 0x35, 1, 1, KC.SPACE]); });
test('Zeilenumbruch und Tab werden zu Tasten; unbekannte Zeichen werden gemeldet', () => {
  assert.deepEqual(encodeText('\n', 'de').bytes, [1, 1, KC.ENTER]); assert.deepEqual(encodeText('\t', 'de').bytes, [1, 1, KC.TAB]);
  assert.deepEqual(encodeText('a☃b', 'de').skipped, ['☃']);
});
test('US-Layout: alles als ASCII-Byte', () => { assert.equal(S(encodeText('Hey! zy?', 'us').bytes), 'Hey! zy?'); });
test('Kombination: Modifikatoren drücken, Taste tippen, in umgekehrter Reihenfolge loslassen', () => {
  assert.deepEqual(encodeSteps([{ t: 'combo', mods: [KC.CTRL, KC.SHIFT], kc: 0x06 }]).bytes, [1, 2, KC.CTRL, 1, 2, KC.SHIFT, 1, 1, 0x06, 1, 3, KC.SHIFT, 1, 3, KC.CTRL]);
});
test('Pause wird als Ziffern mit | abgeschlossen', () => { assert.deepEqual(encodeSteps([{ t: 'delay', ms: 250 }]).bytes, [1, 4, 0x32, 0x35, 0x30, 0x7c]); });
test('Schritte -> Bytes -> Schritte (Rundlauf)', () => {
  const steps = [{ t: 'text', v: 'Hi ' }, { t: 'tap', kc: KC.ENTER }, { t: 'delay', ms: 100 }, { t: 'down', kc: 0xe1 }, { t: 'up', kc: 0xe1 }, { t: 'text', v: 'x' }];
  assert.deepEqual(decodeBytes(encodeSteps(steps).bytes), steps);
});
test('Makro-Speicher: trennen, zusammenfügen, Platzbedarf', () => {
  const macros = [[65, 66], [], [67]]; const buf = joinMacros(macros, 20);
  assert.equal(buf.length, 20); assert.deepEqual([...buf.slice(0, 6)], [65, 66, 0, 0, 67, 0]);
  assert.deepEqual(splitMacros(buf, 4), [[65, 66], [], [67], []]); assert.equal(usedBytes(macros), 6);
  assert.throws(() => joinMacros([new Array(30).fill(65)], 20), /nur 20 frei/);
});
test('Makros lesen/schreiben über das Protokoll (Simulator)', async () => {
  const sim = new SimulatedKeyboard(), via = new Via(sim);
  assert.equal(await via.macroCount(), 16); const size = await via.macroBufferSize(); assert.equal(size, 225);
  const bytes = joinMacros([encodeSteps([{ t: 'text', v: 'Hallo' }, { t: 'tap', kc: KC.ENTER }]).bytes], size);
  await via.writeMacroBuffer(bytes); const back = await via.readMacroBuffer(size);
  assert.deepEqual([...back], [...bytes]); assert.equal(S(splitMacros(back, 16)[0].slice(0, 5)), 'Hallo');
});

test('Wiederholung: die nächsten k Schritte werden n-mal ausgeschrieben', () => {
  const steps = [{ t: 'tap', kc: KC.ENTER }, { t: 'repeat', n: 3, k: 2 }, { t: 'text', v: 'a' }, { t: 'delay', ms: 50 }, { t: 'text', v: 'b' }];
  const one = [1, 1, KC.ENTER], inner = [97, 1, 4, 0x35, 0x30, 0x7c], expect = [...one, ...inner, ...inner, ...inner, 98];
  assert.deepEqual(encodeSteps(steps).bytes, expect);
});
test('Wiederholung: Grenzen und verschachtelte Wiederholungen', () => {
  assert.deepEqual(encodeSteps([{ t: 'repeat', n: 0, k: 0 }, { t: 'text', v: 'x' }]).bytes, [120], 'n und k mindestens 1');
  const nested = encodeSteps([{ t: 'repeat', n: 2, k: 2 }, { t: 'repeat', n: 5, k: 1 }, { t: 'text', v: 'y' }]).bytes;
  assert.deepEqual(nested, [1, 1, 29, 1, 1, 29], 'verschachtelte Wiederholung wird ignoriert, der Rest läuft 2-mal (y = Taste Z im deutschen Layout)');
  assert.equal(encodeSteps([{ t: 'repeat', n: 99, k: 1 }, { t: 'text', v: 'a' }]).bytes.length, 99);
});
test('Ablauf-Einstellung: Modus und Pause als ein Byte', () => {
  assert.equal(cfgToByte({ mode: 'once', gap: 0 }), 0); assert.equal(cfgToByte({ mode: 'hold', gap: 0 }), 1); assert.equal(cfgToByte({ mode: 'toggle', gap: 250 }), 2 | (5 << 2));
  assert.deepEqual(byteToCfg(2 | (5 << 2)), { mode: 'toggle', gap: 250 }); assert.deepEqual(byteToCfg(3), { mode: 'once', gap: 0 }, 'ungültiger Modus 3 = einmal');
  assert.equal(cfgToByte({ mode: 'hold', gap: 99999 }) >> 2, 63, 'Pause wird auf 3150 ms begrenzt'); assert.equal(cfgToByte(null), 0);
  for (const mode of ['once', 'hold', 'toggle']) for (const gap of [0, 50, 1000, 3150]) assert.deepEqual(byteToCfg(cfgToByte({ mode, gap })), { mode, gap });
});
test('Ablauf über das Protokoll lesen und schreiben (Simulator)', async () => {
  const sim = new SimulatedKeyboard(), via = new Via(sim);
  assert.deepEqual(await via.macroLoopGet(), new Array(16).fill(0));
  const cfg = new Array(16).fill(0); cfg[2] = cfgToByte({ mode: 'hold', gap: 100 }); cfg[15] = cfgToByte({ mode: 'toggle', gap: 3150 });
  await via.macroLoopSet(cfg); assert.deepEqual(await via.macroLoopGet(), cfg);
});
test('gespeicherte Makros bekommen standardmäßig den Ablauf „einmal“', () => {
  const mem = new Map(), st = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.deepEqual(loadMacros(3, st)[1].loop, { mode: 'once', gap: 0 });
});
