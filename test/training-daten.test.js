'use strict';
// The training's own store (W-0023): training.json beside the add-on's other files, never in the career.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { erstelle } = require('../addon/training-daten.js');

function aufbau(t) {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'rlhu-training-'));
  t.after(() => fs.rmSync(ordner, { recursive: true, force: true }));
  const datei = path.join(ordner, 'rl-hub-ultimate', 'training.json');
  return { datei, d: erstelle({ fs, path, datei, jetzt: () => new Date('2026-12-21T18:00:00Z') }) };
}

test('no file yet: a fresh start, and saving and loading keep everything', (t) => {
  const { d } = aufbau(t);
  const leer = d.laden();
  assert.deepEqual(leer, { v: 1, rl: {}, formate: {}, spiele: [] });
  d.einrichten(leer, { '1v1': { rl: 3, stufe: 0 } });
  d.speichern(leer);
  assert.deepEqual(d.laden(), leer);
});

test('an empty or broken file: a fresh start, the old file kept beside it', (t) => {
  for (const inhalt of ['', '{ kaputt']) {
    const { d, datei } = aufbau(t);
    fs.mkdirSync(path.dirname(datei), { recursive: true });
    fs.writeFileSync(datei, inhalt);
    assert.deepEqual(d.laden(), { v: 1, rl: {}, formate: {}, spiele: [] });
    assert.equal(fs.readFileSync(`${datei}.kaputt`, 'utf8'), inhalt);
  }
});

test('setting up: the real rank, or three test matches from Rocket I; uneven formats from their basis', (t) => {
  const { d } = aufbau(t);
  const x = d.laden();
  d.einrichten(x, { '1v1': { rl: 3, stufe: 0 }, '2v2': null });
  assert.equal(x.formate['1v1'].s, 9); assert.equal(x.formate['1v1'].tests, 3);
  assert.equal(x.formate['2v2'].s, 6); assert.equal(x.formate['2v2'].tests, 3);
  assert.equal(d.format(x, '1v2').s, 7);
  assert.equal(d.format(x, '3v3').s, 6, 'a format nobody set up starts like "I don\'t know"');
});

test('a match moves the estimate and goes on the list, at most 100 of them', (t) => {
  const { d } = aufbau(t);
  const x = d.laden();
  d.einrichten(x, { '1v1': { rl: 3, stufe: 0 } });
  const r = d.buchen(x, { format: '1v1', b: 9.3, tore: [2, 1], spieler: [{ name: 'Ich', goals: 2 }], key: 'k1' });
  assert.equal(r.vorher, 9); assert.ok(r.nachher > 9);
  assert.equal(x.formate['1v1'].s, r.nachher);
  assert.equal(x.formate['1v1'].spiele, 1); assert.equal(x.formate['1v1'].siege, 1);
  assert.deepEqual(x.spiele[0], { zeit: '2026-12-21T18:00:00.000Z', format: '1v1', tore: [2, 1], b: 9.3, vorher: 9, nachher: r.nachher, test: true, spieler: [{ name: 'Ich', goals: 2 }], key: 'k1' });
  for (let i = 0; i < 104; i++) d.buchen(x, { format: '1v1', b: 9, tore: [1, 2], spieler: [], key: `k${i + 2}` });
  assert.equal(x.spiele.length, 100);
  assert.equal(x.formate['1v1'].spiele, 105);
});

test('an abandoned match is listed and changes nothing', (t) => {
  const { d } = aufbau(t);
  const x = d.laden();
  d.einrichten(x, { '1v1': { rl: 3, stufe: 0 } });
  d.abgebrochen(x, { format: '1v1', key: 'weg' });
  assert.equal(x.formate['1v1'].s, 9); assert.equal(x.formate['1v1'].spiele, 0);
  assert.deepEqual(x.spiele[0], { zeit: '2026-12-21T18:00:00.000Z', format: '1v1', abgebrochen: true, key: 'weg' });
});

test('recordings older than the last 20 matches are to be removed', (t) => {
  const { d } = aufbau(t);
  const x = d.laden();
  for (let i = 0; i < 25; i++) d.buchen(x, { format: '2v2', b: 6, tore: [1, 0], spieler: [], key: `k${i}` });
  assert.deepEqual(d.alteAufnahmen(x), ['k4', 'k3', 'k2', 'k1', 'k0']);
});

test('review M1: a file that cannot be read right now is not taken for a missing one', (t) => {
  const { datei } = aufbau(t);
  const besetzt = { ...fs, readFileSync: () => { throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' }); } };
  const d = erstelle({ fs: besetzt, path, datei });
  assert.throws(() => d.laden(), /EBUSY/);
});
