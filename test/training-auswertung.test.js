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
  assert.deepEqual(A.ABZEICHEN, ['eingestuft', 'aufsteiger', 'zunull', 'hattrick', 'serie5', 'kapitaen', 'allrounder', 'torfest', 'knapp', 'hundert', 'pruefung', 'pokal', 'handicap', 'einheit', 'unterzahl', 'gegenalle']);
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

// Training days (W-0029).
const amTag = (j, m, t, h = 12, min = 0) => new Date(j, m - 1, t, h, min);
const mitTagen = (tage) => ({ ...stand(), tage });

test('a day is the local date, also shortly before and after midnight', () => {
  assert.equal(A.tag(amTag(2026, 12, 31, 23, 59)), '2026-12-31');
  assert.equal(A.tag(amTag(2027, 1, 1, 0, 1)), '2027-01-01');
});

test('a match adds to its day: matches, wins, the estimate of a placed format and how far it moved', () => {
  const tage = {};
  A.tagDazu(tage, spiel(amTag(2026, 12, 24), '1v1', [3, 1], { vorher: 12, nachher: 12.5 }));
  A.tagDazu(tage, spiel(amTag(2026, 12, 24, 20), '1v1', [0, 1], { vorher: 12.5, nachher: 12.25 }));
  A.tagDazu(tage, spiel(amTag(2026, 12, 24, 21), '2v2', [0, 1], { vorher: 10, nachher: 9, test: true }));
  assert.deepEqual(tage, { '2026-12-24': { n: 3, s: 1, r: { '1v1': 12.25 }, p: { '1v1': 0.25 } } });
  A.tagDazu(tage, spiel(amTag(2026, 12, 25), '2v2', [1, 0], { vorher: 9, nachher: 9.5, test: true, einstufung: true }));
  assert.deepEqual(tage['2026-12-25'], { n: 1, s: 1, r: { '2v2': 9.5 } }, 'a placement sets the estimate, it is no progress');
});

test('the day streak runs over month and year, and today may still be empty', () => {
  const d = mitTagen({ '2026-12-30': { n: 1, s: 0 }, '2026-12-31': { n: 2, s: 1 }, '2027-01-01': { n: 1, s: 1 }, '2026-12-28': { n: 1, s: 1 } });
  assert.equal(A.tagesserie(d, amTag(2027, 1, 1, 23)), 3);
  assert.equal(A.tagesserie(d, amTag(2027, 1, 2, 8)), 3, 'yesterday was a training day, today can still become one');
  assert.equal(A.tagesserie(d, amTag(2027, 1, 3)), 0);
  assert.equal(A.tagesserie(stand(), amTag(2027, 1, 3)), 0);
});

test('a month: one entry per day, its sums, and the points each format moved, from its first day on', () => {
  const d = mitTagen({ '2026-11-30': { n: 1, s: 1, p: { '1v1': 5 } }, '2026-12-01': { n: 2, s: 1, p: { '1v1': 0.5 } }, '2026-12-31': { n: 3, s: 3, p: { '1v1': 0.75, '2v2': -0.25 }, e: 1 }, '2027-01-01': { n: 9, s: 9, p: { '1v1': 7 } } });
  const m = A.monat(d, 2026, 11);
  assert.equal(m.tage.length, 31);
  assert.deepEqual(m.tage[0], { tag: '2026-12-01', n: 2, s: 1, e: 0 });
  assert.deepEqual(m.tage[1], { tag: '2026-12-02', n: 0, s: 0, e: 0 });
  assert.deepEqual([m.spiele, m.siege, m.trainiert, m.einheiten], [5, 4, 2, 1]);
  assert.deepEqual(m.punkte, { '1v1': 1.25, '2v2': -0.25 });
  assert.equal(A.monat(d, 2027, 1).tage.length, 28);
});

test('the earlier self: the last day at least four weeks back, until then the oldest from a week on', () => {
  const jetzt = amTag(2027, 1, 30);
  const alt = mitTagen({ '2026-12-20': { n: 1, s: 1, r: { '1v1': 8 } }, '2027-01-02': { n: 1, s: 1, r: { '1v1': 9 } }, '2027-01-03': { n: 1, s: 1, r: { '1v1': 10 } }, '2027-01-29': { n: 1, s: 1, r: { '1v1': 12 } } });
  assert.deepEqual(A.frueher(alt, '1v1', jetzt), { s: 9, tag: '2027-01-02', tage: 28 });
  assert.deepEqual(A.frueher(alt, '1v1', amTag(2026, 12, 30)), { s: 8, tag: '2026-12-20', tage: 10 });
  const zuFrueh = A.frueher(alt, '1v1', amTag(2026, 12, 24));
  assert.equal(zuFrueh.s, undefined);
  assert.equal(A.tag(zuFrueh.ab), '2026-12-27');
  assert.equal(A.frueher(alt, '2v2', jetzt), null);
});

test('matches that leave the rank alone stay out of streak, figures and curve, but count for the week', () => {
  const t = (n) => new Date(2026, 11, 22, n).toISOString();
  const d = stand([spiel(t(3), '1v1', [0, 4], { art: 'pruefung', ohneRang: true }), spiel(t(2), '1v1', [3, 1], { me: { goals: 3, shots: 4 } }), spiel(t(1), '1v1', [2, 1], { me: { goals: 1, shots: 4 } })]);
  assert.equal(A.serie(d), 2);
  assert.equal(A.leistung(d, '1v1').n, 2);
  assert.equal(A.kurve(d, '1v1').length, 2);
  assert.equal(A.woche(d, new Date(2026, 11, 23)).spiele, 3);
});

test('four more badges: exam passed, cup won, session finished, handicap won by two', () => {
  const t = new Date(2026, 11, 22).toISOString();
  const leer = A.abzeichenNeu(stand([spiel(t, '1v1', [0, 4], { art: 'pruefung', ohneRang: true }), spiel(t, '1v1', [3, 2], { art: 'handicap' })]));
  for (const k of ['pruefung', 'pokal', 'einheit', 'handicap']) assert.ok(!leer.includes(k), k);
  const d = { ...stand([spiel(t, '1v1', [4, 1], { art: 'pruefung', ohneRang: true }), spiel(t, '1v1', [3, 1], { art: 'handicap' })]), pokale: [{ zeit: t, format: '1v1' }], tage: { '2026-12-22': { n: 4, s: 2, e: 1 } } };
  for (const k of ['pruefung', 'pokal', 'einheit', 'handicap']) assert.ok(A.abzeichenNeu(d).includes(k), k);
});

// ---- Play profile (W-0030) ----
const linie = (me, team, goals, shots, saves, assists) => ({ me, bot: !me, team, goals, shots, saves, assists });
test('the lines of the hub become sums for the player and the bots, with the goals of their team and against it', () => {
  const eins = A.linienDazu(null, { teamGoals: 3, oppGoals: 1, players: [linie(true, 1, 2, 4, 1, 1), linie(false, 1, 1, 2, 0, 2), linie(false, 0, 1, 3, 2, 0), linie(false, 0, 0, 1, 1, 1)] });
  assert.deepEqual(eins, { ich: { tore: 2, schuesse: 4, paraden: 1, vorlagen: 1, fuer: 3, gegen: 1 }, bots: { tore: 2, schuesse: 6, paraden: 3, vorlagen: 3, fuer: 5, gegen: 7 } });
  const zwei = A.linienDazu(eins, { teamGoals: 0, oppGoals: 2, players: [linie(true, 1, 0, 1, 0, 0), linie(false, 0, 2, 2, 0, 0)] });
  assert.deepEqual(zwei.ich, { tore: 2, schuesse: 5, paraden: 1, vorlagen: 1, fuer: 3, gegen: 3 });
  assert.deepEqual(zwei.bots, { tore: 4, schuesse: 8, paraden: 3, vorlagen: 3, fuer: 7, gegen: 7 });
  assert.equal(A.linienDazu(eins, { teamGoals: 1, oppGoals: 0 }), eins, 'a result without lines changes nothing');
});

const WERTE = { ich: { vorn: 30, ball: 60, boost: 300, luft: 0 }, bots: { vorn: 20, ball: 40, boost: 400, luft: 0 } };
const LINIEN = { ich: { tore: 3, schuesse: 6, paraden: 2, vorlagen: 0, fuer: 3, gegen: 2 }, bots: { tore: 2, schuesse: 8, paraden: 1, vorlagen: 0, fuer: 2, gegen: 3 } };
const auf = (rest) => ({ zeit: '2026-12-24T12:00:00Z', format: '1v1', tore: [3, 2], sieg: true, werte: { 1: WERTE }, linien: LINIEN, ...rest });
test('the play profile compares the player with the bots of the same games, from five recorded games on', () => {
  assert.deepEqual(A.profil({ spiele: [auf(), auf()] }, '1v1'), { n: 2, ab: 5 });
  const p = A.profil({ spiele: Array.from({ length: 5 }, () => auf()) }, '1v1');
  assert.equal(p.n, 5);
  assert.deepEqual(p.achsen, { angriff: 75, abschluss: 100, abwehr: 100, ball: 75, boost: 38, luft: 50 }, 'twice as good is the end, nothing on both sides the middle');
  assert.equal(p.schwach, 'boost');
  assert.equal(p.stark, 'abschluss');
});

test('in a team the profile has teamplay instead of the ball, and leaves out other formats, exams and matches without a recording', () => {
  const zwei = auf({ format: '2v2', linien: { ich: { ...LINIEN.ich, vorlagen: 1, fuer: 4 }, bots: { ...LINIEN.bots, vorlagen: 2, fuer: 8 } } });
  const spiele = [...Array.from({ length: 5 }, () => zwei), auf({ format: '2v2', ohneRang: true }), auf({ format: '2v2', werte: undefined }), auf({ format: '2v2', abgebrochen: true }), auf()];
  const p = A.profil({ spiele }, '2v2');
  assert.equal(p.n, 5);
  assert.equal(p.achsen.team, 50);
  assert.equal('ball' in p.achsen, false);
  assert.equal(A.profil({ spiele }, 'alle').n, 6);
  assert.equal(A.profil({ spiele }, 'alle').achsen.team, 50, 'a duel has no assists and does not count for teamplay');
});

test('the profile looks at the last 20 recorded games, a series counts with all of its games', () => {
  const schwach = { ich: { ...WERTE.ich, boost: 0 }, bots: WERTE.bots };
  const p = A.profil({ spiele: [...Array.from({ length: 7 }, () => auf({ werte: { 1: WERTE, 2: WERTE, 3: WERTE } })), auf({ werte: { 1: schwach } })] }, '1v1');
  assert.equal(p.n, 21);
  assert.equal(p.achsen.boost, 38);
});

test('a damaged entry is left out of the profile, the page still opens', () => {
  const heil = Array.from({ length: 5 }, () => auf());
  for (const rest of [{ werte: { 1: null } }, { werte: 'x' }, { werte: { 1: { ich: WERTE.ich } } }, { linien: { bots: LINIEN.bots } }]) assert.equal(A.profil({ spiele: [auf(rest), ...heil] }, '1v1').n, 5, JSON.stringify(rest));
});
