'use strict';
// The rules of the Mans: MMR, captains, the ranking of a region and when it is open. Today is 2028-02-23, a Wednesday.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const M = require('../addon/mans.js')(R);
const { laufend, ICH, MEIN } = require('./laufend.js');

const alt = (mmr) => { const z = M.neu(true); for (const x of z) { x[0] = mmr; x[3] = 9; } return z; };
const p = (id, r, c = id, s = 80) => ({ id, r, c, s });

// ---- MMR ----
test('what a round is worth', () => {
  const eins = (ich, er, sieger) => { const tab = { 1: ich, 2: alt(er) }; return M.runde(tab, 1, [[1], [2]], sieger)[1]; };
  assert.deepEqual([eins(alt(1000), 1000, 0), eins(alt(1000), 1000, 1)], [20, -20]);
  assert.equal(eins(alt(1000), 1200, 0), 30, '200 MMR less');
  assert.deepEqual([eins(M.neu(true), 1000, 0), eins(M.neu(true), 1000, 1)], [55, -55], 'the first five rounds');
  assert.equal(eins(alt(2500), 100, 0), 1, 'never nothing');
  assert.equal(eins(alt(100), 2500, 1), 0, 'never below 100');
  const tab = { 1: M.neu(true), 2: alt(1000) };
  const schritte = Array.from({ length: 6 }, () => { tab[1][2][0] = tab[2][2][0] = 1000; return M.runde(tab, 3, [[1], [2]], 0)[1]; });
  assert.deepEqual(schritte, [55, 55, 55, 55, 55, 20]);
  assert.deepEqual(tab[1][2].slice(1), [6, 0, 6]);
});

test('a whole team wins or loses the same, by its average', () => {
  const tab = { 1: alt(1100), 2: alt(900), 3: alt(1000), 4: alt(1000) };
  assert.deepEqual(M.runde(tab, 2, [[1, 2], [3, 4]], 1), { 1: -20, 2: -20, 3: 20, 4: 20 });
  assert.equal(tab[3][1][0], 1020);
  assert.equal(tab[3][0][0], 1000, 'the other modes stay');
});

test('ranks, and the chance to win by strength', () => {
  assert.deepEqual([1250, 1249, 1100, 1099, 950, 949, 100].map(M.rang), ['S', 'A', 'A', 'B', 'B', 'C', 'C']);
  assert.ok(M.siegchance(84, 80) > 0.66 && M.siegchance(84, 80) < 0.72);
  assert.ok(M.siegchance(92, 80) > 0.9 && M.siegchance(92, 80) < 0.95);
});

test('a new month: a quarter of the way back, wins and losses from zero', () => {
  const tab = { 1: alt(1200), 2: M.neu(false) };
  Object.assign(tab[2][0], [800, 4, 7]);
  M.neuerMonat(tab);
  assert.deepEqual([tab[1][0], tab[2][0]], [[1150, 0, 0, 9], [850, 0, 0]]);
  assert.deepEqual(M.liste({ ...tab, 3: M.neu(true) }, 1), [1, 2], 'without a round I am not in the ranking');
});

// ---- Captains ----
test('4 Mans: the best one picks one, the other captain gets the last', () => {
  const leute = [p(1, 1000), p(2, 1300), p(3, 1200), p(4, 1100)];
  assert.deepEqual(M.teile(leute, 1, []), [[3, 1], [2, 4]], 'my team comes first');
  assert.deepEqual(M.teile([p(1, 1300), p(2, 1000), p(3, 1200), p(4, 1100)], 1, [2]), [[1, 2], [3, 4]]);
});

test('6 Mans: one pick, then two, then the rest', () => {
  const leute = [p(1, 900), p(2, 1500), p(3, 1400), p(4, 1300), p(5, 1200), p(6, 1100)];
  assert.deepEqual(M.teile(leute, 1, []), [[2, 4, 1], [3, 5, 6]]);
  const zweiter = [p(1, 1400), p(2, 1500), p(3, 900), p(4, 1300), p(5, 1200), p(6, 1100)], w = M.wahl(zweiter, 1);
  assert.deepEqual([w.dran, w.selbst, w.zug, w.frei.map((x) => x.id)], [1, true, 1, [5, 6, 3]], 'the better captain has already picked');
  assert.deepEqual(M.teile(zweiter, 1, [3, 6]), [[1, 3, 6], [2, 4, 5]]);
  assert.equal(M.wahl(zweiter, 1, [], 0).zug, 0, 'for the window, pick by pick');
});

test('picks that do not fit are refused', () => {
  const leute = [p(1, 1400), p(2, 1500), p(3, 900), p(4, 1300), p(5, 1200), p(6, 1100)];
  for (const meine of [[], [3], [3, 3], [3, 4], [3, 99], [3, 5, 6], [2, 3], [1, 3]]) assert.equal(M.teile(leute, 1, meine), null, JSON.stringify(meine));
  assert.equal(M.teile([p(1, 900), p(2, 1500)], 1, [2]), null, 'nothing to pick in 2 Mans');
});

test('a captain prefers a club mate, up to 40 points', () => {
  const kapitaen = p(1, 1500, 7);
  assert.equal(M.bester([p(2, 1000), p(3, 961, 7)], kapitaen).id, 3);
  assert.equal(M.bester([p(2, 1000), p(3, 959, 7)], kapitaen).id, 2);
});

// ---- The ranking of a region over half a year ----
function halbesJahr(saat, staerke) {
  const z = R.wuerfel('test', saat, staerke), leute = Array.from({ length: 120 }, (_, i) => ({ id: i + 2, s: i < 12 ? 78 + i : 45 + Math.round((z() + z() + z()) / 3 * 46) })), tab = Object.fromEntries(leute.map((x) => [x.id, M.neu(false)]));
  const jede = (n, f) => { for (let i = 0; i < n; i++) f(i); }, monat = () => { jede(24, () => M.tag(tab, leute, z)); };
  jede(4, () => { monat(); M.neuerMonat(tab); });
  tab[1] = M.neu(true);
  const ich = { id: 1, s: staerke }, plaetze = [];
  jede(6, (m) => {
    jede(24, (t) => {
      M.tag(tab, leute, z);
      if (t % 8) return;
      jede(3, () => {
        const mit = (x) => ({ ...x, r: tab[x.id][2][0] }), { teams } = M.wahl(M.lobby(leute.map(mit), mit(ich), 3, z), null);
        const s = teams.map((t2) => t2.reduce((n, x) => n + x.s, 0) / 3);
        M.runde(tab, 3, teams.map((t2) => t2.map((x) => x.id)), z() < M.siegchance(s[0], s[1]) ? 0 : 1);
      });
    });
    if (m) plaetze.push(M.liste(tab, 3).indexOf(1) + 1);
    if (m < 5) M.neuerMonat(tab);
  });
  return { tab, leute, platz: plaetze.reduce((a, b) => a + b, 0) / plaetze.length }; // without the first month
}
test('the ranking stays sensible over months', () => {
  const laeufe = (s) => [1, 2, 3].map((i) => halbesJahr(i, s)), gut = laeufe(90), mittelgut = laeufe(78), neuling = laeufe(66), im = (l) => l.reduce((n, x) => n + x.platz, 0) / l.length;
  assert.ok(im(gut) < im(mittelgut) && im(mittelgut) < im(neuling), [gut, mittelgut, neuling].map(im).join());
  const { tab, leute } = gut[0], l = M.liste(tab, 3), s = Object.fromEntries([...leute, { id: 1, s: 90 }].map((x) => [x.id, x.s])), schnitt = (ids) => ids.reduce((n, id) => n + s[id], 0) / ids.length;
  assert.ok(schnitt(l.slice(0, 10)) > schnitt(l) + 8, `${schnitt(l.slice(0, 10))} ${schnitt(l)}`);
  const raenge = l.map((id) => M.rang(tab[id][2][0])), zahl = (r) => raenge.filter((x) => x === r).length;
  assert.ok(zahl('S') >= 2 && zahl('S') <= 16 && zahl('A') >= 12 && zahl('A') <= 36, `S ${zahl('S')} A ${zahl('A')}`);
  const summe = l.reduce((n, id) => n + tab[id][2][0], 0) / l.length;
  assert.ok(Math.abs(summe - 1000) < 20, String(summe));
});

// ---- When it is open ----
const mans = (mehr = {}) => ({ region: 'sam', tage: [], runden: { tag: null, n: 0 }, offen: null, tab: {}, ...mehr });
const rl = (mehr = {}) => ({ plan: [], camp: null, mans: mans(), ...mehr });
const am = (tag) => Object.assign(laufend(), { currentDate: tag });
const grund = (state, r = rl()) => (M.zu(state, r) || { grund: null }).grund;

test('closed on days with a tournament, open on the day after', () => {
  assert.equal(M.zu(laufend(), rl()), null);
  for (const [von, bis] of [['2028-03-04', '2028-03-06'], ['2028-03-25', '2028-03-27'], ['2028-07-01', '2028-07-03']]) {
    assert.deepEqual(M.zu(am(von), rl()), { grund: 'locked', ab: R.plusTage(bis, 1) });
    assert.equal(grund(am(bis)), 'locked');
    assert.equal(grund(am(R.plusTage(bis, 1))), null);
  }
  assert.deepEqual(M.zu(am('2028-09-19'), rl()), { grund: 'late', ab: null }, 'after the worlds');
});

test('closed in the bootcamp, on the evening of a date, when I am away', () => {
  assert.equal(grund(laufend(), rl({ camp: { montag: '2028-02-21' } })), 'camp');
  for (const [art, st] of [['scrim', 'accepted'], ['show', 'accepted'], ['scrim', 'waiting'], ['scrim', 'played']]) assert.equal(grund(laufend(), rl({ plan: [{ id: 1, art, st, tag: '2028-02-23' }] })), 'taken', `${art} ${st}`);
  assert.equal(grund(laufend(), rl({ plan: [{ id: 1, art: 'scrim', st: 'cancelled', tag: '2028-02-23' }] })), null);
  const s = laufend();
  s.players.find((x) => x.id === ICH).absence = { until: '2028-02-25' };
  assert.deepEqual(M.zu(s, rl()), { grund: 'away', ab: '2028-02-26' });
});

test('an evening of Mans counts like a scrim, once for the whole evening', () => {
  const plan = [{ id: 1, art: 'show', st: 'accepted', tag: '2028-02-26' }];
  assert.equal(grund(laufend(), rl({ plan })), null);
  const voll = [...plan, { id: 2, art: 'scrim', st: 'accepted', tag: '2028-02-25' }];
  assert.deepEqual(M.zu(laufend(), rl({ plan: voll })), { grund: 'evenings', ab: '2028-02-28' });
  assert.equal(grund(laufend(), rl({ plan: voll, mans: mans({ tage: ['2028-02-23'] }) })), null, 'today has already been counted');
  const r = rl({ plan, mans: mans({ tage: ['2028-02-23', '2028-02-16'] }) });
  assert.equal(R.abende(r, '2028-02-24'), 3);
  assert.equal(R.planbar(laufend(), r, '2028-02-27', 1), 'evenings', 'no scrim on top of it');
  assert.equal(R.planbar(laufend(), r, '2028-02-28', 1), null);
  const partner = { ich: { plaetze: [{ st: 'laeuft', v: 'abende' }] }, club: { plaetze: [] } };
  assert.equal(grund(laufend(), rl({ plan: voll, partner })), null, 'a fourth evening from a partner');
});

test('three rounds are enough, and one at a time', () => {
  assert.equal(grund(laufend(), rl({ mans: mans({ tage: ['2028-02-23'], runden: { tag: '2028-02-23', n: 3 } }) })), 'runden');
  assert.equal(grund(laufend(), rl({ mans: mans({ runden: { tag: '2028-02-22', n: 3 } }) })), null);
  assert.equal(grund(laufend(), rl({ mans: mans({ offen: { id: 'm1' } }) })), 'offen');
  assert.equal(grund(Object.assign(laufend(), { pendingMatch: 7 })), 'offen');
});

// ---- The lobby of the evening ----
test('the same evening always gives the same people', () => {
  const s = laufend(), m = mans({ tab: { [ICH]: M.neu(true) } });
  for (const x of M.leute(s, 'sam')) m.tab[x.id] = M.neu(false);
  assert.deepEqual(M.leute(s, 'sam').map((x) => x.id), [5, 6, 8, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29], 'the region, also my own team mates');
  const r = rl({ mans: m }), ids = (n) => M.lobbyHeute(s, r, n).map((x) => x.id);
  assert.deepEqual([1, 2, 3].map((n) => ids(n).length), [2, 4, 6]);
  assert.equal(ids(3)[0], ICH);
  assert.deepEqual(M.lobbyHeute(structuredClone(s), structuredClone(r), 3).map((x) => x.id), ids(3));
  const erste = ids(3);
  m.runden = { tag: s.currentDate, n: 1 };
  assert.notDeepEqual(ids(3), erste, 'the next round has other ones');
  for (const x of s.players) if (x.id !== ICH && x.id !== 20) x.absence = { until: '2028-03-01' };
  assert.equal(M.lobbyHeute(s, r, 3), null, 'not enough people');
  assert.deepEqual(M.lobbyHeute(s, r, 1).map((x) => x.id), [ICH, 20]);
  assert.equal(M.region(s), R.club(s, MEIN).region);
});
