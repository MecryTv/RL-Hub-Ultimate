'use strict';
// What the training derives from its match list (W-0023): weekly goals, the win streak, badges, performance figures.
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../addon/training-auswertung.js');

// A match entry as training-daten.js stores it; me: the player's own line.
const spiel = (zeit, format, tore, { me = {}, ...rest } = {}) => ({
  zeit: zeit instanceof Date ? zeit.toISOString() : zeit, format, tore, b: 12, vorher: 12, nachher: 12, test: false,
  spieler: [{ me: true, bot: false, goals: 0, assists: 0, saves: 0, shots: 0, score: 0, ...me }, { me: false, bot: true, goals: 1 }], key: null, ...rest,
});
const platziert = { s: 11.39, u: 1, tests: 0, testErg: [true, false, false], spiele: 3, siege: 1, letzte: [], best: 13, startS: 12, aufstiege: 1 };
const stand = (spiele = [], formate = { '1v1': platziert }) => ({ v: 1, rl: {}, formate, spiele });

test('three weekly goals, the same all week, chosen only from what can be played', () => {
  const mo = new Date(2026, 11, 21, 0, 30), so = new Date(2026, 11, 27, 23, 0);
  const d = stand([], { '1v1': platziert, '2v2': { ...platziert, tests: 3, testErg: [] } });
  const a = A.wochenziele(d, mo).map((z) => z.k);
  assert.equal(a.length, 3);
  assert.equal(new Set(a).size, 3);
  assert.deepEqual(A.wochenziele(d, so).map((z) => z.k), a);
  // All even formats placed, none this week: no placement goal, in any week of a year.
  const alle = stand([], { '1v1': platziert, '2v2': platziert, '3v3': platziert });
  for (let w = 0; w < 52; w++) assert.ok(!A.wochenziele(alle, new Date(2026, 0, 5 + 7 * w, 12)).some((z) => z.k === 'einstufung'));
  for (const z of A.wochenziele(d, mo)) assert.ok(typeof z.text === 'string' && z.ziel >= 1 && z.stand === 0);
});

test('the week runs from Monday 00:00 to Sunday in local time, whatever the time zone', () => {
  const jetzt = new Date(2026, 11, 21, 0, 30);
  const d = stand([spiel(new Date(2026, 11, 21, 0, 10), '1v1', [3, 1]), spiel(new Date(2026, 11, 20, 23, 30), '1v1', [3, 1])]);
  assert.deepEqual(A.woche(d, jetzt), { spiele: 1, siege: 1 });
  assert.equal(A.montag(new Date(2026, 11, 27, 22, 0)).getTime(), new Date(2026, 11, 21).getTime());
});

test('weekly goals count from the match list, abandoned matches count for nothing', () => {
  const jetzt = new Date(2026, 11, 23, 12);
  const d = stand([spiel(new Date(2026, 11, 22), '1v1', [3, 0], { me: { goals: 3 }, bestOf: 3 }), { zeit: new Date(2026, 11, 22).toISOString(), format: '1v1', abgebrochen: true, key: null }]);
  const z = Object.fromEntries(A.ZIELE.map((x) => [x.k, x.zaehlt(A.gespielt(d))]));
  assert.equal(z.zunull, 1); assert.equal(z.hattrick, 1); assert.equal(z.serie, 1); assert.equal(z.spiele, 1); assert.equal(z['siege:1v1'], 1); assert.equal(z['siege:2v2'], 0);
  assert.equal(A.woche(d, jetzt).spiele, 1);
});

test('the win streak goes over abandoned matches and ends at a loss; a series counts by games won', () => {
  const t = (n) => new Date(2026, 11, 22, n).toISOString();
  assert.equal(A.serie(stand([spiel(t(5), '1v1', [2, 1]), spiel(t(4), '1v1', [3, 2]), { zeit: t(3), format: '1v1', abgebrochen: true }, spiel(t(2), '1v1', [0, 1])])), 2);
  assert.equal(A.serie(stand([spiel(t(5), '1v1', [0, 1]), spiel(t(4), '1v1', [3, 2])])), 0);
  assert.equal(A.serie(stand([spiel(t(5), '2v2', [4, 6], { sieg: true, bestOf: 3 })])), 1, 'won 2:1 in games with fewer goals');
});

test('badges: earned by the state of the store, each only once', () => {
  const t = (n) => new Date(2026, 11, 22, n).toISOString();
  assert.deepEqual(A.ABZEICHEN, ['eingestuft', 'aufsteiger', 'zunull', 'hattrick', 'serie5', 'kapitaen', 'allrounder', 'torfest', 'knapp', 'hundert', 'unterzahl', 'gegenalle']);
  assert.deepEqual(A.abzeichenNeu(stand([spiel(t(1), '1v1', [1, 2], { einstufung: true })], { '1v1': { ...platziert, aufstiege: 0 } })), ['eingestuft']);
  assert.deepEqual(A.abzeichenNeu(stand([spiel(t(1), '1v1', [3, 0], { me: { goals: 3 } })], { '1v1': { ...platziert, aufstiege: 0 } })), ['zunull', 'hattrick']);
  const knapp = (n) => stand(Array.from({ length: n }, (_, i) => spiel(t(i), '1v1', [3, 2])), { '1v1': { ...platziert, aufstiege: 0 } });
  assert.ok(!A.abzeichenNeu(knapp(2)).includes('knapp'));
  assert.ok(A.abzeichenNeu(knapp(3)).includes('knapp'));
  assert.ok(A.abzeichenNeu(stand([], { '1v1': { ...platziert, s: 15 } })).includes('kapitaen'));
  assert.ok(!A.abzeichenNeu(stand([], { '1v1': { ...platziert, s: 14.9 } })).includes('kapitaen'));
  assert.deepEqual(A.abzeichenNeu({ ...stand([spiel(t(1), '1v1', [3, 0])]), abzeichen: { zunull: '2026-12-01', aufsteiger: '2026-12-01' } }), []);
});

test('performance of a format: win rate, goals, shot accuracy of the player, no trend with fewer than 31 games', () => {
  const t = (n) => new Date(2026, 11, 20, n).toISOString();
  const d = stand([spiel(t(3), '1v1', [5, 9], { me: { goals: 5, shots: 8, saves: 2, score: 1044 } }), spiel(t(2), '1v1', [5, 7], { me: { goals: 5, shots: 9, saves: 6, score: 1347 } }),
    spiel(t(1), '1v1', [9, 8], { me: { goals: 9, shots: 13, saves: 1, score: 1431 } }), spiel(t(0), '2v2', [1, 0], { me: { goals: 1, shots: 1 } })]);
  const l = A.leistung(d, '1v1');
  assert.equal(l.n, 3);
  assert.equal(l.quote, 1 / 3);
  assert.equal(l.tore, 19 / 3);
  assert.equal(l.treffer, 19 / 30);
  assert.equal(l.paraden, 3);
  assert.equal(l.trend, null);
  assert.equal(A.leistung(d, 'alle').n, 4);
  assert.deepEqual(A.kurve(stand([spiel(t(2), '1v1', [1, 2], { vorher: 13, nachher: 12.1 }), spiel(t(1), '1v1', [9, 8], { vorher: 12, nachher: 13 })]), '1v1'),
    [{ s: 13, auf: true, sieg: true }, { s: 12.1, auf: false, sieg: false }]);
});

test('a store from part 1 (no badges, no series length) works in every function', () => {
  const alt = { v: 1, rl: { '1v1': { rl: 4, stufe: 0 } }, formate: { '1v1': platziert }, spiele: [spiel('2026-12-20T18:03:52.608Z', '1v1', [9, 8], { test: true })] };
  assert.doesNotThrow(() => { A.wochenziele(alt, new Date()); A.serie(alt); A.abzeichenNeu(alt); A.leistung(alt, 'alle'); A.kurve(alt, '1v1'); A.woche(alt, new Date()); });
});

test('final #5: a series counts per game: figures per game, hat-trick and goal fest from its best single game', () => {
  const t = new Date(2026, 11, 22).toISOString();
  const bo3 = spiel(t, '1v1', [6, 5], { ich: { goals: 6, shots: 12, saves: 3, assists: 0, score: 900 }, partien: 3, besteTore: 2, meisteTore: 4, me: { goals: 2 } });
  const d = stand([bo3]);
  assert.equal(A.leistung(d, '1v1').tore, 2);
  assert.equal(A.leistung(d, '1v1').treffer, 0.5);
  assert.ok(!A.abzeichenNeu(d).includes('hattrick'));
  assert.ok(!A.abzeichenNeu(d).includes('torfest'), 'eleven goals over three games are no goal fest');
});

test('final #9: the Captain badge needs a placed format, not just a high start', () => {
  assert.ok(!A.abzeichenNeu(stand([], { '2v2': { ...platziert, s: 17, tests: 2 } })).includes('kapitaen'));
});
