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
  assert.deepEqual(x.spiele[0], { zeit: '2026-12-21T18:00:00.000Z', format: '1v1', tore: [2, 1], sieg: true, bestOf: 1, b: 9.3, vorher: 9, nachher: r.nachher, test: true, einstufung: false, spieler: [{ name: 'Ich', goals: 2 }], key: 'k1' });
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

test('the booking that ends the test matches marks the placement, badges are stamped once', (t) => {
  const { d } = aufbau(t);
  const x = d.laden();
  d.einrichten(x, { '1v1': { rl: 4, stufe: 0 } });
  const buch = (tore) => d.buchen(x, { format: '1v1', b: 12, tore, bestOf: 1, spieler: [{ me: true, goals: tore[0], shots: 5 }], key: null });
  assert.equal(buch([9, 8]).einstufung, false);
  buch([5, 7]);
  const r = buch([5, 9]);
  assert.equal(r.einstufung, true);
  assert.deepEqual(r.neu, ['eingestuft']);
  assert.equal(x.spiele[0].einstufung, true);
  assert.equal(x.spiele[0].bestOf, 1);
  assert.equal(x.abzeichen.eingestuft, '2026-12-21T18:00:00.000Z');
  assert.deepEqual(buch([1, 2]).neu, []);
});

test('a series counts by the games won, not by the goals', (t) => {
  const { d } = aufbau(t);
  const x = d.laden();
  d.einrichten(x, { '2v2': { rl: 4, stufe: 0 } });
  d.buchen(x, { format: '2v2', b: 12, tore: [4, 6], sieg: true, bestOf: 3, spieler: [], key: null });
  assert.equal(x.spiele[0].sieg, true);
  assert.equal(x.formate['2v2'].siege, 1);
  assert.deepEqual(x.formate['2v2'].testErg, [true]);
});

test('resetting a format starts it again from its real rank, the match list stays', (t) => {
  const { d } = aufbau(t);
  const x = d.laden();
  d.einrichten(x, { '2v2': { rl: 5, stufe: 2 } });
  d.buchen(x, { format: '2v2', b: 17, tore: [3, 1], spieler: [], key: null });
  d.zuruecksetzen(x, '2v2');
  assert.equal(x.formate['2v2'].s, 17); assert.equal(x.formate['2v2'].tests, 3); assert.equal(x.formate['2v2'].spiele, 0);
  assert.equal(x.spiele.length, 1);
});

test('review M2: a file whose parts have the wrong shape is kept beside and not used; a missing rl is filled in', (t) => {
  for (const inhalt of [{ v: 1, rl: {}, formate: [], spiele: [] }, { v: 1, rl: 5, formate: {}, spiele: [] }]) {
    const { d, datei } = aufbau(t);
    fs.mkdirSync(path.dirname(datei), { recursive: true });
    fs.writeFileSync(datei, JSON.stringify(inhalt));
    assert.deepEqual(d.laden(), { v: 1, rl: {}, formate: {}, spiele: [] });
    assert.ok(fs.existsSync(`${datei}.kaputt`));
  }
  const { d, datei } = aufbau(t);
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  fs.writeFileSync(datei, JSON.stringify({ v: 1, formate: { '1v1': { s: 9 } }, spiele: [] }));
  assert.deepEqual(d.laden(), { v: 1, rl: {}, formate: { '1v1': { s: 9 } }, spiele: [] });
});

test('a second broken file does not replace the first one kept beside', (t) => {
  const { d, datei } = aufbau(t);
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  fs.writeFileSync(datei, 'eins');
  d.laden();
  fs.writeFileSync(datei, 'zwei');
  d.laden();
  const neben = fs.readdirSync(path.dirname(datei)).filter((n) => n.includes('.kaputt')).map((n) => fs.readFileSync(path.join(path.dirname(datei), n), 'utf8')).sort();
  assert.deepEqual(neben, ['eins', 'zwei']);
});

test('final #8: a store from part 1 gets the placement mark on the test match that ended it', (t) => {
  const { d, datei } = aufbau(t);
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  const test_ = (zeit, nachher) => ({ zeit, format: '1v1', tore: [1, 2], b: 12, vorher: 12, nachher, test: true, spieler: [], key: null });
  fs.writeFileSync(datei, JSON.stringify({ v: 1, rl: { '1v1': { rl: 4, stufe: 0 } }, formate: { '1v1': { s: 11.39, u: 1, tests: 0, testErg: [true, false, false], spiele: 3, siege: 1, letzte: [], best: 13, startS: 12, aufstiege: 1 }, '2v2': { s: 17, u: 3, tests: 3, testErg: [], spiele: 0, siege: 0, letzte: [], best: 17, startS: 17, aufstiege: 0 } },
    spiele: [test_('2026-12-20T18:21:33Z', 11.39), test_('2026-12-20T18:12:44Z', 12.1), test_('2026-12-20T18:03:52Z', 13)] }));
  const x = d.laden();
  assert.deepEqual(x.spiele.map((e) => !!e.einstufung), [true, false, false]);
});

// Days, kinds and optional parts (W-0025 to W-0029).
const schreiben = (datei, inhalt) => { fs.mkdirSync(path.dirname(datei), { recursive: true }); fs.writeFileSync(datei, JSON.stringify(inhalt)); };
const PLATZIERT = { s: 11.39, u: 1, tests: 0, testErg: [true, false, false], spiele: 3, siege: 1, letzte: [], best: 13, startS: 12, aufstiege: 1 };

test('a match is kept on its day, a finished store of 0.7 gets its days from the match list', (t) => {
  const { d, datei } = aufbau(t);
  const e = (tag, nachher, rest) => ({ zeit: new Date(2026, 11, tag, 12).toISOString(), format: '1v1', tore: [2, 1], sieg: true, b: 12, vorher: 12, nachher, test: false, spieler: [], key: null, ...rest });
  schreiben(datei, { v: 1, rl: {}, formate: { '1v1': PLATZIERT }, spiele: [e(20, 11.5, { vorher: 11.25 }), e(20, 11.25, { vorher: 11 }), { zeit: new Date(2026, 11, 19, 12).toISOString(), format: '1v1', abgebrochen: true, key: null }, e(18, 11, { test: true, einstufung: true })] });
  const x = d.laden();
  assert.deepEqual(x.tage, { '2026-12-18': { n: 1, s: 1, r: { '1v1': 11 } }, '2026-12-20': { n: 2, s: 2, r: { '1v1': 11.5 }, p: { '1v1': 0.5 } } });
  d.buchen(x, { format: '1v1', b: 11, tore: [0, 1], spieler: [], key: null });
  const heute = x.tage[require('../addon/training-auswertung.js').tag(new Date('2026-12-21T18:00:00Z'))];
  assert.equal(heute.n, 1); assert.equal(heute.s, 0); assert.equal(heute.r['1v1'], x.formate['1v1'].s);
});

test('a match without the rank is listed with its kind and leaves the format as it was', (t) => {
  const { d } = aufbau(t);
  const x = { v: 1, rl: {}, formate: { '1v1': { ...PLATZIERT } }, spiele: [] };
  const r = d.buchen(x, { format: '1v1', b: 14.39, tore: [4, 1], spieler: [], key: null, art: 'pruefung', ohneRang: true });
  assert.deepEqual(x.formate['1v1'], PLATZIERT);
  assert.equal(r.vorher, 11.39); assert.equal(r.nachher, 11.39);
  assert.equal(x.spiele[0].art, 'pruefung'); assert.equal(x.spiele[0].ohneRang, true); assert.equal(x.spiele[0].sieg, true);
});

test('broken optional parts are dropped, the rest of the store stays', (t) => {
  const { d, datei } = aufbau(t);
  schreiben(datei, { v: 1, rl: {}, formate: { '1v1': PLATZIERT }, spiele: [], tage: [], zuletzt: 'x', cup: { runden: 'x' }, pokale: {}, einheit: { format: '1v1' }, abzeichen: null });
  assert.deepEqual(d.laden(), { v: 1, rl: {}, formate: { '1v1': PLATZIERT }, spiele: [] });
  const ganz = { v: 1, rl: {}, formate: { '1v1': PLATZIERT }, spiele: [], tage: { '2026-12-20': { n: 1, s: 1 } }, zuletzt: { mates: ['Vapor'], gegner: ['Ember'] }, cup: { format: '1v1', runden: [['ich']], ergebnisse: [] }, pokale: [], einheit: { format: '1v1', schwerpunkt: 'abwehr', spiele: [] }, abzeichen: { zunull: 'x' } };
  schreiben(datei, ganz);
  assert.deepEqual(d.laden(), ganz);
});

test('starting a format again ends its cup and its session, those of another format go on', (t) => {
  const { d } = aufbau(t);
  const x = { v: 1, rl: {}, formate: { '1v1': { ...PLATZIERT }, '2v2': { ...PLATZIERT } }, spiele: [], cup: { format: '1v1', runden: [] }, einheit: { format: '2v2', spiele: [] } };
  d.zuruecksetzen(x, '1v1');
  assert.equal(x.cup, undefined);
  assert.equal(x.einheit.format, '2v2');
});

test('0.8.0 review: a format that starts again forgets its old estimates, so the earlier self is not from before; the points of the days stay', (t) => {
  const { d } = aufbau(t), x = d.laden();
  x.formate['1v1'] = { ...PLATZIERT };
  x.tage = { '2026-11-20': { n: 2, s: 1, r: { '1v1': 18.8, '2v2': 9 }, p: { '1v1': 0.5 } }, '2026-11-21': { n: 1, s: 1 } };
  d.zuruecksetzen(x, '1v1');
  assert.deepEqual(x.tage, { '2026-11-20': { n: 2, s: 1, r: { '2v2': 9 }, p: { '1v1': 0.5 } }, '2026-11-21': { n: 1, s: 1 } });
});
