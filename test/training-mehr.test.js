'use strict';
// The rules of the special training matches (W-0025 to W-0028): cup, session, weekly exam, earlier self, handicap.
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../addon/training-auswertung.js');
const M = require('../addon/training-mehr.js')(A);

const F = { s: 10, u: 1, tests: 0, testErg: [true, false, false], spiele: 9, siege: 4, letzte: [], best: 13, startS: 12, aufstiege: 1 };
const JETZT = new Date(2026, 11, 24, 12); // a Thursday
const am = (t, h = 12) => new Date(2026, 11, t, h).toISOString();
const spiel = (zeit, tore, rest = {}) => ({ zeit, format: '1v1', tore, sieg: tore[0] > tore[1], b: 10, vorher: 10, nachher: 10.2, test: false, spieler: [{ me: true, goals: tore[0], saves: 2, assists: 0, shots: 5, score: 400 }], key: null, ...rest });
const stand = (rest) => ({ v: 1, rl: {}, formate: { '1v1': F, '2v2': F, '3v3': { ...F, tests: 2 } }, spiele: [], ...rest });
const folge = (...x) => { let i = 0; return () => x[i++ % x.length]; };

test('nothing opens before the placement in the format', () => {
  for (const art of M.ARTEN) assert.equal(M.geht(stand(), '3v3', art, JETZT), false, art);
  assert.equal(M.geht(stand(), '1v1', 'quatsch', JETZT), false);
});

test('no opponent comes back on purpose: there is no rival', () => {
  assert.deepEqual(M.ARTEN, ['cup', 'einheit', 'pruefung', 'frueher', 'handicap']);
  assert.equal(M.geht(stand(), '1v1', 'rivale', JETZT), false);
});

test('a new cup: eight different teams, the player first', () => {
  for (const x of [0, 0.3, 0.99]) {
    const c = M.cupNeu('1v1', () => x);
    assert.equal(c.runden[0].length, 8);
    assert.equal(new Set(c.runden[0]).size, 8);
    assert.equal(c.runden[0][0], 'ich');
    assert.equal(M.cupGegner(c), c.runden[0][1]);
  }
});

test('a won cup: three rounds, stronger opponents each time, then a trophy', () => {
  const d = stand({ cup: M.cupNeu('1v1', () => 0.4) }), stufen = [];
  for (let r = 0; r < 3; r++) {
    assert.equal(M.geht(d, '1v1', 'cup', JETZT), true);
    stufen.push(Math.round(M.stufe(d, '1v1', 'cup', JETZT) * 10) / 10);
    assert.notEqual(M.cupGegner(d.cup), 'ich');
    M.nachMatch(d, spiel(am(24), [5, 3], { art: 'cup', bestOf: 3 }), { partien: [2, 1], zufall: () => 0.4 });
  }
  assert.deepEqual(stufen, [9.5, 10.2, 10.8]);
  assert.deepEqual(d.cup.runden.map((r) => r.length), [8, 4, 2, 1]);
  assert.deepEqual(d.cup.ergebnisse.map((r) => r.length), [4, 2, 1]);
  assert.deepEqual(d.cup.ergebnisse[0][0], [2, 1]);
  assert.equal(d.cup.runden[3][0], 'ich');
  assert.ok(d.cup.fertig && d.cup.sieg);
  assert.deepEqual(d.pokale, [{ zeit: am(24), format: '1v1' }]);
  assert.equal(M.geht(d, '1v1', 'cup', JETZT), false, 'the next one has to be started first');
});

test('a lost cup match ends the cup, the rest is drawn to a winner', () => {
  const d = stand({ cup: M.cupNeu('1v1', () => 0.4) });
  M.nachMatch(d, spiel(am(24), [1, 6], { art: 'cup', bestOf: 3 }), { partien: [0, 2], zufall: folge(0.1, 0.9, 0.6) });
  assert.deepEqual(d.cup.runden.map((r) => r.length), [8, 4, 2, 1]);
  assert.ok(!d.cup.runden[1].includes('ich'));
  assert.ok(d.cup.fertig && !d.cup.sieg);
  assert.equal(d.pokale, undefined);
  for (const runde of d.cup.ergebnisse) for (const [a, b] of runde) assert.ok(Math.max(a, b) === 2 && Math.min(a, b) < 2);
});

test('a cup goes on only in its own format', () => {
  const d = stand({ cup: M.cupNeu('1v1', () => 0.4) });
  assert.equal(M.geht(d, '2v2', 'cup', JETZT), false);
  assert.equal(M.geht(stand(), '1v1', 'cup', JETZT), false, 'none started');
});

test('a session: warm-up, two focus matches, closing match, each with its strength; then it is finished and marked on the day', () => {
  const d = stand({ einheit: M.einheitNeu('1v1', 'abwehr'), tage: { '2026-12-24': { n: 1, s: 1 } } }), stufen = [];
  for (const tore of [[4, 3], [2, 2], [1, 3], [2, 0]]) {
    stufen.push(Math.round(M.stufe(d, '1v1', 'einheit', JETZT) * 10) / 10);
    M.nachMatch(d, spiel(new Date(2026, 11, 24, 13).toISOString(), tore, { art: 'einheit' }), {});
  }
  assert.deepEqual(stufen, [9, 10.3, 10.3, 10.6]);
  assert.deepEqual(d.einheit.spiele.map((x) => x.ziel), [undefined, true, false, undefined], 'the focus counts in the two middle matches');
  assert.deepEqual(d.einheit.spiele[0], { tore: [4, 3], sieg: true, vorher: 10, nachher: 10.2, tor: 4, paraden: 2 });
  assert.equal(d.einheit.fertig, true);
  assert.equal(d.tage['2026-12-24'].e, 1);
  assert.equal(M.geht(d, '1v1', 'einheit', JETZT), false);
});

test('the focus goals: goals conceded, own goals by format, assists only with a team mate', () => {
  const e = (tore, me) => spiel(am(24), tore, { spieler: [{ me: true, ...me }] });
  const z = (sp, k) => M.einheitZiel(sp, k);
  assert.equal(z('abwehr', '1v1').erreicht(e([0, 2], {})), true);
  assert.equal(z('abwehr', '1v1').erreicht(e([9, 3], {})), false);
  assert.equal(z('abschluss', '1v1').n, 3); assert.equal(z('abschluss', '2v2').n, 2);
  assert.equal(z('abschluss', '2v2').erreicht(e([4, 0], { goals: 1 })), false);
  assert.equal(z('zusammenspiel', '2v2').erreicht(e([4, 0], { assists: 2 })), true);
  assert.deepEqual(M.schwerpunkte('1v1'), ['abwehr', 'abschluss']);
  assert.equal(M.einheitNeu('1v1', 'zusammenspiel'), null);
  assert.equal(M.einheitNeu('1v1', 'toString'), null);
  assert.equal(M.einheitNeu('2v2', 'zusammenspiel').schwerpunkt, 'zusammenspiel');
});

test('the weekly exam: one rank above, ten minutes, once from Monday to Sunday; an abandoned one does not count', () => {
  assert.equal(M.stufe(stand(), '1v1', 'pruefung', JETZT), 13);
  assert.equal(M.vorgabe('pruefung').matchLength, 'TenMinutes');
  assert.equal(M.geht(stand(), '1v1', 'pruefung', JETZT), true);
  const am21 = stand({ spiele: [spiel(am(21, 1), [0, 3], { art: 'pruefung', ohneRang: true })] });
  assert.equal(M.geht(am21, '2v2', 'pruefung', JETZT), false, 'one per week over all formats');
  assert.equal(M.geht(am21, '1v1', 'pruefung', new Date(2026, 11, 28, 0, 5)), true);
  assert.equal(M.geht(stand({ spiele: [{ zeit: am(23), format: '1v1', abgebrochen: true, art: 'pruefung', key: null }] }), '1v1', 'pruefung', JETZT), true);
});

test('the earlier self and the handicap', () => {
  const d = stand({ tage: { '2026-11-20': { n: 1, s: 1, r: { '1v1': 7.5 } } } });
  assert.equal(M.stufe(d, '1v1', 'frueher', JETZT), 7.5);
  assert.equal(M.geht(d, '1v1', 'frueher', JETZT), true);
  assert.equal(M.geht(d, '2v2', 'frueher', JETZT), false);
  assert.equal(M.stufe(d, '1v1', 'handicap', JETZT), 9);
  assert.deepEqual([[3, 1], [2, 1], [1, 4]].map((tore) => M.geschafft(spiel(am(24), tore, { art: 'handicap' }))), [true, false, false]);
  assert.deepEqual(M.handicap(stand({ spiele: [spiel(am(24), [3, 1], { art: 'handicap' }), spiel(am(24), [2, 1], { art: 'handicap' }), spiel(am(24), [9, 1])] })), { n: 2, m: 1 });
  assert.deepEqual(M.ARTEN.filter(M.ohneRang), ['pruefung', 'frueher']);
  assert.deepEqual(M.vorgabe('cup'), { bestOf: 3, matchLength: 'FiveMinutes', boost: 'NormalBoost' });
});

test('an ordinary match changes nothing here', () => {
  const d = stand({ cup: M.cupNeu('1v1', () => 0.4), einheit: M.einheitNeu('1v1', 'abwehr') }), vorher = JSON.stringify(d);
  M.nachMatch(d, spiel(am(24), [3, 1]), {});
  assert.equal(JSON.stringify(d), vorher);
});
