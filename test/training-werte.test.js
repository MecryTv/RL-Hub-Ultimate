'use strict';
// The training's ranks, formats and its assessor (W-0023): pure numbers, the values come from the design.
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../addon/training-werte.js');
const { vonRL, rangVon, start, chance, wertung, lernen, gegner, rating, einsatz, FORMATE, RAENGE, art } = W;
const nah = (a, b, eps = 1e-4) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

test('eight ranks and nine formats', () => {
  assert.deepEqual(RAENGE.map((r) => r.name), ['Rookie', 'Trainee', 'Talent', 'Starter', 'Playmaker', 'Captain', 'Professional', 'Icon']);
  assert.deepEqual(RAENGE[3].farbe, ['#5fe0d2', '#167a72']);
  assert.deepEqual(FORMATE.map((f) => f.k), ['1v1', '2v2', '3v3', '1v2', '1v3', '2v3', '2v1', '3v1', '3v2']);
  assert.deepEqual(FORMATE.find((f) => f.k === '2v1'), { k: '2v1', wir: 2, sie: 1, basis: '2v2' });
  assert.deepEqual(['1v1', '1v3', '3v2'].map(art), ['gleich', 'unter', 'ueber']);
});

test('real rank to step, step to rank', () => {
  assert.equal(vonRL(0, 1), 1); assert.equal(vonRL(3, 0), 9); assert.equal(vonRL(7, 2), 21);
  assert.deepEqual(rangVon(9.64), { t: 3, s: 0 }); assert.deepEqual(rangVon(21.5), { t: 7, s: 0 }); assert.deepEqual(rangVon(2.99), { t: 0, s: 2 });
});

test('where a format starts', () => {
  assert.deepEqual(start('1v1', { rl: 2, stufe: 1 }), { s: 7, u: 3, tests: 3, testErg: [] });
  assert.deepEqual(start('2v2', {}), { s: 6, u: 4, tests: 3, testErg: [] });
  assert.deepEqual(start('1v2', { basis: { s: 9 } }), { s: 7, u: 2, tests: 0, testErg: [] });
  assert.equal(start('3v1', { basis: { s: 9 } }).s, 13);
  assert.equal(start('1v3', { basis: { s: 1 } }).s, 0);
});

test('chance, result and learning', () => {
  assert.equal(chance(9, 9), 0.5); nah(chance(9, 9.3), 0.4502);
  nah(wertung(true, 1), 0.8333); assert.equal(wertung(true, 3), 1);
  nah(wertung(false, -1), 0.1667); assert.equal(wertung(false, -5), 0);
  const n = lernen({ s: 9, u: 0.5, tests: 0, testErg: [] }, { b: 9.3, sieg: true, tordiff: 1 });
  nah(n.s, 9.1916, 1e-3); assert.equal(n.u, 0.5);
});

test('the bots: a little above during training, exactly at it in test matches', () => {
  assert.equal(gegner({ s: 9, tests: 0 }), 9.3); assert.equal(gegner({ s: 9, tests: 2 }), 9);
  assert.equal(rating(0), 30); assert.equal(rating(21), 118); assert.equal(rating(9), 67.7);
  assert.deepEqual(einsatz({ s: 9, u: 0.5, tests: 0 }), { sieg: 19, niederlage: -14 });
});

test('three test matches, up to five while every result is the same', () => {
  let f = start('2v2', {});
  const spiel = (sieg) => { f = lernen(f, { b: gegner(f), sieg, tordiff: sieg ? 2 : -2 }); return f.tests; };
  assert.deepEqual([spiel(true), spiel(true), spiel(true)], [2, 1, 1]);
  assert.equal(spiel(true), 1);
  assert.equal(spiel(true), 0);
  assert.equal(f.testErg.length, 5);
  f = start('2v2', {});
  assert.deepEqual([spiel(true), spiel(false), spiel(true)], [2, 1, 0]);
});

test('a whole step up or down is marked, and the estimate stays in its range', () => {
  const auf = lernen({ s: 9.95, u: 1, tests: 0, testErg: [] }, { b: 9.95, sieg: true, tordiff: 3 });
  assert.equal(auf.auf, true); assert.equal(auf.ab, false); assert.ok(auf.s >= 10);
  const ab = lernen({ s: 10.05, u: 1, tests: 0, testErg: [] }, { b: 10.05, sieg: false, tordiff: -3 });
  assert.equal(ab.ab, true);
  // Even bots and a clear result move the estimate by two steps, which the range cuts at both ends.
  assert.equal(lernen({ s: 21.9, u: 4, tests: 0, testErg: [] }, { b: 21.9, sieg: true, tordiff: 5 }).s, 21.99);
  assert.equal(lernen({ s: 0.1, u: 4, tests: 0, testErg: [] }, { b: 0.1, sieg: false, tordiff: -5 }).s, 0);
});
