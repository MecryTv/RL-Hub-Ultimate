'use strict';
// Recordings of training matches (W-0030): arming the plugin, collecting its files, and what the store keeps of them.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { erstelle } = require('../addon/training-aufnahmen.js');

const JETZT = Date.parse('2026-12-24T18:00:00Z'), TAG = 24 * 3600 * 1000;
const key = (vor = 0) => (JETZT - vor).toString(36);
const KURZ = { v: 1, ich: 0, spieler: [{ name: 'Ich', ich: true, team: 0, beruehrungen: 50, kmh: 60, ueberschall: 10, luft: 12, boostMin: 400, zonen: [40, 30, 30] }, { name: 'Zephyr', ich: false, team: 1, beruehrungen: 40, kmh: 50, ueberschall: 8, luft: 6, boostMin: 300, zonen: [50, 30, 20] }] };

function aufbau(t, { dateien = fs, auswerten = (d) => { if (!d.t) throw new Error('no samples'); return KURZ; } } = {}) {
  const bakkes = fs.mkdtempSync(path.join(os.tmpdir(), 'rlhu-aufnahmen-'));
  t.after(() => fs.rmSync(bakkes, { recursive: true, force: true }));
  const quelle = path.join(bakkes, 'data', 'ultimatereplays'), logs = [];
  fs.mkdirSync(quelle, { recursive: true });
  const a = erstelle({ fs: dateien, path, bakkes: () => bakkes, auswerten, log: (m) => logs.push(m), jetzt: () => JETZT });
  return { a, logs, quelle, lege: (name, inhalt = '{"t":[1]}') => fs.writeFileSync(path.join(quelle, name), inhalt), da: () => fs.readdirSync(quelle).sort() };
}

test('the plugin is armed right after the hub for the next game of a training match, and disarmed with it', (t) => {
  const { a } = aufbau(t), lauf = { fixtureId: 2000007, key: 'k1', partien: 1 };
  assert.deepEqual(a.befehle(['rcon_refresh_allowed', 'rlcareer_arm 2000007 size=2', 'rlcareer_start_match 1'], lauf),
    ['rcon_refresh_allowed', 'rlcareer_arm 2000007 size=2', 'ultimatereplays_arm training-k1-2', 'rlcareer_start_match 1']);
  assert.deepEqual(a.befehle(['rlcareer_disarm'], null), ['rlcareer_disarm', 'ultimatereplays_arm -'], 'also after the last game, when no match is running anymore');
  assert.deepEqual(a.befehle(['rlcareer_disarm'], null), ['rlcareer_disarm'], 'once');
  assert.deepEqual(a.befehle(['rlcareer_arm 7'], lauf), ['rlcareer_arm 7'], 'a career game');
  assert.deepEqual(a.befehle(['rlcareer_arm 2000007'], null), ['rlcareer_arm 2000007']);
  assert.equal(a.befehle(null, lauf), null);
});

test('a recording goes into its match, with the figures for the play profile, and its file goes', (t) => {
  const { a, lege, da } = aufbau(t), e = { key: key(), format: '1v1', tore: [3, 1] };
  lege(`training-${key()}-1.json`); lege('4ab0cbf2-3804-1.json'); lege('status.json');
  assert.equal(a.einsammeln({ spiele: [e] }), true);
  assert.deepEqual(e.aufnahmen, [{ n: 1, kurz: KURZ }]);
  assert.deepEqual(e.werte, { 1: { ich: { vorn: 30, ball: 50, boost: 400, luft: 12 }, bots: { vorn: 20, ball: 40, boost: 300, luft: 6 } } });
  assert.deepEqual(da(), ['4ab0cbf2-3804-1.json', 'status.json'], 'files of the career stay');
  assert.equal(a.einsammeln({ spiele: [e] }), false, 'nothing new');
});

test('the match that is still running keeps its files until it is booked', (t) => {
  const { a, lege, da } = aufbau(t);
  lege(`training-${key()}-1.json`);
  assert.equal(a.einsammeln({ spiele: [] }, key()), false);
  assert.equal(da().length, 1);
});

test('files without a match: an abandoned one goes, an unknown one stays for a week', (t) => {
  const { a, lege, da } = aufbau(t);
  lege(`training-${key(1000)}-1.json`); lege(`training-${key(TAG)}-1.json`); lege(`training-${key(8 * TAG)}-1.json`);
  assert.equal(a.einsammeln({ spiele: [{ key: key(1000), format: '1v1', abgebrochen: true }] }), false);
  assert.deepEqual(da(), [`training-${key(TAG)}-1.json`]);
});

test('a broken recording goes with a line in the log, a busy one is read again later', (t) => {
  const e = { key: key(), format: '1v1', tore: [3, 1] };
  const kaputt = aufbau(t);
  kaputt.lege(`training-${key()}-1.json`, '{"t":[1');
  assert.equal(kaputt.a.einsammeln({ spiele: [e] }), false);
  assert.deepEqual(kaputt.da(), []);
  assert.match(kaputt.logs.join(), /could not be read/);
  let besetzt = true;
  const u = aufbau(t, { dateien: { ...fs, readFileSync: (...x) => { if (besetzt) throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' }); return fs.readFileSync(...x); } } });
  u.lege(`training-${key()}-1.json`);
  assert.equal(u.a.einsammeln({ spiele: [e] }), false);
  assert.equal(u.da().length, 1);
  besetzt = false;
  assert.equal(u.a.einsammeln({ spiele: [e] }), true);
});

test('a file that cannot be deleted is not counted twice', (t) => {
  const u = aufbau(t, { dateien: { ...fs, unlinkSync: () => { throw new Error('EPERM'); } } }), e = { key: key(), format: '1v1', tore: [3, 1] };
  u.lege(`training-${key()}-1.json`);
  u.a.einsammeln({ spiele: [e] }); u.a.einsammeln({ spiele: [e] });
  assert.equal(e.aufnahmen.length, 1);
  assert.deepEqual(Object.keys(e.werte), ['1']);
});

test('the path of the replay comes from the hub, also when it is later than the recording', (t) => {
  const { a, lege } = aufbau(t), e = { key: key(), format: '1v1', tore: [3, 1], bestOf: 3 }, fx = { games: [{}, {}] }, letzte = { key: key(), fx };
  lege(`training-${key()}-1.json`); lege(`training-${key()}-2.json`);
  a.einsammeln({ spiele: [e] }, null, letzte);
  assert.deepEqual(e.aufnahmen.map((x) => [x.n, x.replay]), [[1, undefined], [2, undefined]]);
  fx.games[1].replay = 'Kick Off\\B.replay';
  assert.equal(a.einsammeln({ spiele: [e] }, null, letzte), true);
  assert.deepEqual(e.aufnahmen.map((x) => [x.n, x.replay]), [[1, undefined], [2, 'Kick Off\\B.replay']]);
  assert.equal(a.einsammeln({ spiele: [e] }, null, letzte), false);
});

test('reports stay for the last 20 recorded matches, their figures for all', (t) => {
  const { a, lege } = aufbau(t);
  const spiele = Array.from({ length: 22 }, (_, i) => ({ key: key(i), format: '1v1', tore: [1, 0], aufnahmen: i ? [{ n: 1, kurz: KURZ }] : undefined, werte: i ? { 1: {} } : undefined }));
  lege(`training-${key()}-1.json`);
  a.einsammeln({ spiele });
  assert.equal(spiele.filter((e) => e.aufnahmen).length, 20);
  assert.equal(spiele[21].aufnahmen, undefined);
  assert.ok(spiele[21].werte);
});

test('without BakkesMod nothing happens', () => {
  const a = erstelle({ fs, path, bakkes: () => null, auswerten: () => KURZ, log() {}, jetzt: () => JETZT });
  assert.equal(a.einsammeln({ spiele: [] }), false);
});
