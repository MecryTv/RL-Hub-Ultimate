'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { orange, tauscheAutos, tauscheAnstoss, tauschePunktezeile } = require('../addon/seiten.js');

const s = { startDate: '2026-10-01', userPlayerId: 19 };

test('the test match of the dev app is always on orange', () => {
  for (let id = 1; id < 20; id++) assert.equal(orange({ startDate: '2026-10-01', userPlayerId: 1 }, { id, seite: 'orange' }), true);
});

test('same series, same color', () => {
  const erste = orange(s, { id: 3518 });
  for (let i = 0; i < 50; i++) assert.equal(orange(s, { id: 3518 }), erste);
});

test('roughly 50/50 and not alternating', () => {
  const r = Array.from({ length: 2000 }, (_, i) => orange(s, { id: 3000 + i }));
  const n = r.filter(Boolean).length;
  assert.ok(n > 900 && n < 1100, `orange: ${n} von 2000`);
  const wechsel = r.filter((x, i) => i && x !== r[i - 1]).length;
  assert.ok(wechsel > 850 && wechsel < 1150, `Wechsel: ${wechsel}`);
});

test('another career draws differently', () => {
  const t = { ...s, startDate: '2027-10-01' };
  const gleich = Array.from({ length: 500 }, (_, i) => orange(s, { id: i }) === orange(t, { id: i })).filter(Boolean).length;
  assert.ok(gleich > 180 && gleich < 320, `gleich: ${gleich} von 500`);
});

test('spectating and manager careers stay blue', () => {
  for (let i = 0; i < 200; i++) {
    assert.equal(orange(s, { id: i, spectating: true }), false);
    assert.equal(orange({ startDate: '2026-10-01' }, { id: i }), false);
  }
  assert.equal(orange(null, { id: 1 }), false);
  assert.equal(orange(s, null), false);
});

test('cars there and back', () => {
  const a = { map: 'x', cars: [{ type: 'human', team: 0 }, { type: 'rlbot', team: 1, name: 'B' }] };
  const b = tauscheAutos(a);
  assert.deepEqual(b.cars.map((c) => c.team), [1, 0]);
  assert.equal(b.ultimateOrange, true);
  assert.deepEqual(tauscheAutos(b), a);
  assert.equal(a.cars[0].team, 0);
});

test('kickoff styles move with the opponent', () => {
  assert.deepEqual(tauscheAnstoss({ seed: 1, teams: { 1: { lean: 'x' } } }), { seed: 1, teams: { 0: { lean: 'x' } } });
  assert.deepEqual(tauscheAnstoss({ seed: 1 }), { seed: 1 });
});

test('score bug', () => {
  assert.deepEqual(tauschePunktezeile({ game: 1, left: 'MIB', right: 'M80' }), { game: 1, left: 'M80', right: 'MIB' });
  assert.equal(tauschePunktezeile(null), null);
});
