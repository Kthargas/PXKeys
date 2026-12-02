import test from 'node:test';
import assert from 'node:assert/strict';
import { matchProfile, normalizeExe, isIgnoredApp, makeDefault, makeProfile, loadProfiles, saveProfiles, TEMPLATES } from '../src/profiles.js';
import { lightHSV } from '../src/lightsim.js';
import { RGB_EFFECTS } from '../src/config.js';

test('Programmname wird normalisiert', () => { assert.equal(normalizeExe(' WoW.EXE '), 'wow'); });
test('Profil passt auf Programm, Standard nie', () => {
  const list = [makeDefault(), makeProfile({ name: 'WoW', apps: ['Wow.exe', 'wowclassic'] })];
  assert.equal(matchProfile(list, 'wow').name, 'WoW'); assert.equal(matchProfile(list, 'WOWCLASSIC').name, 'WoW');
  assert.equal(matchProfile(list, 'notepad'), null); assert.equal(matchProfile(list, ''), null);
});
test('Desktop/Taskleiste/eigene App werden ignoriert', () => {
  for (const n of ['explorer', 'GMMK2 Studio', 'electron', '']) assert.ok(isIgnoredApp(n));
  assert.ok(!isIgnoredApp('wow'));
});
test('Speichern/Laden', () => {
  const mem = new Map(); const st = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.equal(loadProfiles(st).length, 1); saveProfiles([makeDefault(), makeProfile()], st); assert.equal(loadProfiles(st).length, 2);
});
test('Vorlagen sind gültig', () => {
  for (const t of TEMPLATES) { assert.ok(t.rgb.effect > 0 && t.rgb.effect < RGB_EFFECTS.length, t.id); assert.ok(t.rgb.brightness <= 255); }
});
test('Lichtsimulation liefert gültige Werte für alle Effekte', () => {
  for (let fx = 0; fx < RGB_EFFECTS.length; fx++) {
    const [h, s, v] = lightHSV({ effect: fx, brightness: 200, speed: 100, hue: 50, sat: 255 }, 1.3, 0.4, 0.5, 7);
    assert.ok(h >= 0 && h <= 360 && s >= 0 && s <= 1 && v >= 0 && v <= 1.0001, `Effekt ${fx}: ${h} ${s} ${v}`);
  }
});
