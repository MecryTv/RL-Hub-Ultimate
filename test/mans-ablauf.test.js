'use strict';
// The Mans day by day, through the real ultimate.js and a small stand-in for the hub. Today is 2028-02-23, a Wednesday.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const M = require('../addon/mans.js')(R);
const { start, sicher, ohnePartner, spieler } = require('./umgebung.js');
const { ICH, MEIN } = require('./laufend.js');

function bereit(aenderung) {
  const x = start(aenderung);
  assert.deepEqual(x.tu({ art: 'start' }), { ok: true });
  ohnePartner(x);
  assert.deepEqual(x.tu({ art: 'mans' }), { ok: true });
  const m = x.s.rlhu.mans, bis = (tag) => {
    for (let i = 0; i < 400 && x.s.currentDate < tag; i++) {
      const r = x.weiter();
      if (r.stopped === 'matchday') x.s.fixtures = x.s.fixtures.filter((f) => f.id !== r.fixtureId);
    }
    assert.ok(x.s.currentDate >= tag);
  };
  // Captains pick the first ones that are free.
  const meine = (n) => { const leute = M.lobbyHeute(x.s, x.s.rlhu, n), ids = []; for (let w; (w = M.wahl(leute, ICH, ids)).dran != null;) ids.push(w.frei[0].id); return ids; };
  const los = (n, mehr = {}) => x.tu({ art: 'mans-start', n, runde: M.runden(x.s.rlhu, x.s.currentDate) + 1, meine: meine(n), ...mehr });
  const partie = () => x.s.fixtures.find((f) => f.rlhu === (m.offen || {}).id);
  return { ...x, m, bis, los, meine, partie, post: () => x.s.inbox.map((q) => q.title), geld: () => x.s.wallet.balance, mmr: (n, id = ICH) => m.tab[id][n - 1][0] };
}

// ---- The first visit ----
test('nothing is written before the page is opened, then the ranking already has a past', () => {
  const x = start();
  x.tu({ art: 'start' });
  x.weiter();
  assert.equal(x.s.rlhu.mans, undefined);
  x.tu({ art: 'mans' });
  const { mans: m } = x.s.rlhu;
  assert.equal(m.region, 'sam');
  assert.deepEqual(Object.keys(m.tab).map(Number), [ICH, 5, 6, 8, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29]);
  assert.deepEqual(m.tab[ICH], M.neu(true));
  assert.ok(m.tab[26][0][0] > m.tab[29][0][0], 'strength shows');
  assert.equal(m.gestern[3].length, 13, 'I am not in it yet');
  const vorher = JSON.stringify(m);
  x.tu({ art: 'mans' });
  assert.equal(JSON.stringify(m), vorher, 'a second visit changes nothing');
  assert.ok(vorher.length < 4000, String(vorher.length));
});

test('without a club there are no Mans', () => {
  const x = start();
  x.tu({ art: 'start' });
  x.s.userTeamId = -1;
  assert.equal(x.tu({ art: 'mans' }).ok, false);
  assert.equal(x.s.rlhu.mans, undefined);
});

// ---- Days and months ----
test('ten days at once are the same as ten days one by one', () => {
  const a = bereit(), b = bereit();
  a.bis('2028-03-03');
  b.s.currentDate = '2028-03-03';
  b.s.fixtures = b.s.fixtures.filter((f) => f.played || f.date > '2028-03-03');
  b.engine.nextUserSeries(b.s, b.rand);
  assert.deepEqual(b.m, a.m);
});

test('the others play every day, but not during a tournament', () => {
  const x = bereit(), tab = () => JSON.stringify(x.m.tab);
  let vorher = tab();
  x.bis('2028-02-24');
  assert.notEqual(tab(), vorher);
  x.bis('2028-03-03');
  vorher = tab();
  x.bis('2028-03-06');
  assert.equal(tab(), vorher, '1v1 from the 4th to the 6th');
  x.bis('2028-03-07');
  assert.notEqual(tab(), vorher);
});

test('the region changes: whoever leaves is gone, new ones start at 1000', () => {
  const x = bereit();
  spieler(x.s, 26).retired = true;
  Object.assign(spieler(x.s, 20), { teamId: 10 });
  Object.assign(spieler(x.s, 30), { teamId: 13 });
  x.bis('2028-03-04');
  assert.equal(x.m.tab[26], undefined);
  assert.equal(x.m.tab[20], undefined);
  assert.ok(x.m.tab[30]);
});

test('the prize money of a month comes once, and only for ten rounds', () => {
  const x = bereit(), geld = x.geld();
  Object.assign(x.m.tab[ICH][0], [2500, 9, 1, 10]);
  Object.assign(x.m.tab[ICH][1], [2400, 8, 1, 9]);
  x.bis('2028-03-01');
  assert.equal(x.geld(), geld + 2000, 'first in 2 Mans, nine rounds are not enough in 4 Mans');
  assert.deepEqual(x.m.tab[ICH][0], [2125, 0, 0, 10]);
  assert.deepEqual(x.m.ende.modi.map((e) => [e.p, e.genug, e.preis, e.r, e.neu]), [[1, true, 2000, 2500, 2125], [1, false, 0, 2400, 2050], [0, false, 0, 1000, 1000]]);
  assert.equal(x.m.ende.monat, '2028-02');
  const m = x.s.inbox.find((q) => /^Mans:/.test(q.title));
  assert.deepEqual([m.title, m.body], ['Mans: Februar ist vorbei', '2 Mans: Platz 1. 4 Mans: Platz 1. Dein Preisgeld: $2.000.']);
  x.bis('2028-03-03');
  assert.equal(x.geld(), geld + 2000);
  assert.deepEqual(x.tu({ art: 'mans-monat' }), { ok: true });
  assert.equal(x.m.ende, null);
  x.bis('2028-04-02');
  assert.equal(x.post().filter((q) => /^Mans:/.test(q)).length, 1, 'no message about a month without a round of mine');
});

test('several months at once are closed one by one', () => {
  const x = bereit();
  Object.assign(x.m.tab[ICH][0], [2500, 9, 1, 10]);
  x.s.currentDate = '2028-05-02';
  x.s.fixtures = x.s.fixtures.filter((f) => f.played);
  x.engine.nextUserSeries(x.s, x.rand);
  assert.equal(x.m.monat, '2028-05');
  assert.ok(x.mmr(1) < 1640 && x.mmr(1) > 1600, `three times a quarter of the way: ${x.mmr(1)}`);
  assert.equal(x.post().filter((q) => /^Mans:/.test(q)).length, 1);
});

test('a fault in the Mans does not stop anything else', () => {
  const x = bereit();
  x.m.tab = null;
  const e = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  x.weiter();
  assert.equal(e.st, 'accepted');
  assert.equal(x.s.rlhu.partner.heute, '2028-02-24');
  assert.ok(x.logs.some((l) => /Ultimate, 2028-02-24/.test(l)));
});

// ---- A round ----
test('the round becomes a match of the hub on the same evening', () => {
  const x = bereit();
  assert.deepEqual(x.los(3), { ok: true });
  const fx = x.partie(), { teams } = x.m.offen;
  assert.deepEqual([x.m.offen.id, x.m.offen.fx, fx.date, fx.kickoff, fx.bestOf, fx.stage, fx.teamSize, fx.homeId], ['m1', fx.id, '2028-02-23', true, 3, 'mans', 3, MEIN]);
  assert.deepEqual(fx.lineups, { [MEIN]: teams[0], [fx.awayId]: teams[1] });
  assert.ok(teams[0].includes(ICH) && new Set(teams.flat()).size === 6);
  assert.notEqual(fx.awayId, MEIN);
  assert.deepEqual(x.m.tage, ['2028-02-23']);
  assert.deepEqual(x.weiter(), { stopped: 'matchday', fixtureId: fx.id }, 'the day waits for it');
  assert.equal(x.los(3).ok, false, 'one at a time');
});

test('what the window must not be able to do', () => {
  const x = bereit(), nein = (mehr, n = 3) => assert.equal(x.los(n, mehr).ok, false, JSON.stringify(mehr));
  nein({ n: 4 }); nein({ n: '3' }); nein({ runde: 2 }); nein({ runde: 0 }); nein({ meine: null }); nein({ meine: [ICH] }); nein({ meine: [999, 998] });
  x.s.pendingMatch = 7;
  nein({});
  x.s.pendingMatch = null;
  x.s.currentDate = '2028-03-04';
  nein({});
  assert.equal(x.s.fixtures.filter((f) => f.rlhu).length, 0);
  assert.deepEqual(x.m.tage, []);
});

test('if the other captain is a club mate, the match still has two clubs', () => {
  const x = bereit((s) => { s.players = s.players.filter((p) => [ICH, 5, 6].includes(p.id) || p.teamId !== MEIN); });
  for (const p of x.s.players) if (![ICH, 5].includes(p.id)) p.absence = { until: '2028-02-25' };
  assert.deepEqual(x.los(1), { ok: true });
  const fx = x.partie();
  assert.deepEqual(x.m.offen.teams, [[ICH], [5]]);
  assert.equal(fx.awayId, 15, 'the strongest other club of the region');
  x.engine.simulateFixture(x.s, fx, x.rand);
  assert.equal(x.s.rlhu.zoff[5], undefined, 'no rivalry with him');
  assert.equal(x.m.ergebnis.rivale, null);
});

test('a won round: MMR of everybody, XP, rivalry, nothing else', () => {
  const x = bereit();
  x.los(3);
  const fx = x.partie(), [wir, sie] = x.m.offen.teams, felder = ['form', 'followers', 'morale', 'rating', 'season', 'potential', 'intl'];
  const leute = () => JSON.stringify([...wir, ...sie].map((id) => felder.map((k) => spieler(x.s, id)[k]))), vorher = leute(), zaehler = { ...x.s.rlhu.partner.zaehler }, xp = spieler(x.s, ICH).strengthProgress, mmr = x.mmr(3, sie[0]), { abst } = x.s.rlhu;
  x.engine.simulateFixture(x.s, fx, x.rand);
  assert.equal(leute(), vorher);
  assert.ok(Math.abs(spieler(x.s, ICH).strengthProgress - xp - 0.02) < 1e-9, 'half the XP, simulated');
  assert.deepEqual(x.s.rlhu.partner.zaehler, { ...zaehler, mans: 1 }, 'only the rounds, for the tasks of the partners');
  assert.equal(x.s.rlhu.abst, abst);
  assert.deepEqual([x.s.news.length, x.s.social.posts.length, x.post().length], [0, 0, 0]);
  assert.ok(x.mmr(3) > 1040, 'the first rounds count more');
  assert.ok(x.mmr(3, sie[0]) < mmr);
  assert.deepEqual(x.m.tab[ICH][2].slice(1), [1, 0, 1]);
  assert.equal(x.s.rlhu.zoff[sie[0]], 0.25);
  assert.deepEqual([x.m.runden.n, x.m.offen, x.m.verlauf[3]], [1, null, [x.mmr(3)]]);
  const e = x.m.ergebnis;
  assert.deepEqual([e.n, e.runde, e.wir, e.sie, e.spiele.length, e.xp, e.selbst, e.d[ICH], e.vorher[ICH]], [3, 1, 2, 0, 2, 20, false, x.mmr(3) - 1000, 1000]);
  assert.equal(x.m.letzte[0].gegen.length, 3);
  assert.equal(R.bonus(x.s, x.s.rlhu, fx, ICH), 0);
  x.engine.simulateFixture(x.s, fx, x.rand);
  assert.equal(x.m.runden.n, 1, 'once');
});

test('played game by game it is booked once too, with all the XP', () => {
  const x = bereit();
  x.los(2);
  const fx = x.partie(), xp = spieler(x.s, ICH).strengthProgress;
  x.engine.applyUserResult(x.s, fx, { wir: false }, x.rand);
  assert.ok(x.m.offen, 'the series is still running');
  x.engine.applyUserResult(x.s, fx, { wir: true }, x.rand);
  x.engine.applyUserResult(x.s, fx, { wir: false }, x.rand);
  assert.deepEqual([x.m.offen, x.m.ergebnis.wir, x.m.ergebnis.sie, x.m.ergebnis.xp], [null, 1, 2, 20]);
  assert.ok(x.mmr(2) < 1000);
  assert.ok(Math.abs(spieler(x.s, ICH).strengthProgress - xp - 0.02) < 1e-9);
  x.weiter();
  assert.equal(x.s.fixtures.some((f) => f.rlhu), false, 'the match is gone the next day');
  assert.equal(x.m.ergebnis, null);
});

test('three rounds an evening, then it is over for today', () => {
  const x = bereit();
  for (const n of [1, 2, 3]) { assert.deepEqual(x.los(n), { ok: true }); x.engine.simulateFixture(x.s, x.partie(), x.rand); }
  assert.equal(x.los(1).ok, false);
  assert.deepEqual(x.m.tage, ['2028-02-23']);
  assert.equal(R.abende(x.s.rlhu, '2028-02-23'), 1);
  x.weiter();
  assert.deepEqual(x.los(1), { ok: true });
});

test('leaving costs 30 MMR and the evening, with our button and with that of the hub', () => {
  for (const weg of [(x) => x.tu({ art: 'mans-weg' }), (x) => x.engine.forfeitUserSeries(x.s, x.partie(), x.rand)]) {
    const x = bereit();
    x.los(3);
    weg(x);
    assert.deepEqual([x.mmr(3), x.m.tab[ICH][2].slice(1), x.m.offen, x.m.runden.n, x.m.weg], [970, [0, 1, 1], null, 3, '2028-02-23']);
    assert.equal(x.los(3).ok, false);
    assert.equal(x.tu({ art: 'mans-weg' }).ok, false);
    assert.equal(x.weiter().stopped, 'day');
    assert.equal(x.mmr(3), 970);
  }
  const y = bereit();
  y.los(3);
  y.s.pendingMatch = y.partie().id;
  assert.equal(y.tu({ art: 'mans-weg' }).ok, false, 'not while the match is running');
});

test('loading again gives the same people and the same result', () => {
  const x = bereit(), kopie = JSON.parse(JSON.stringify(x.s));
  x.los(3);
  const meine = { lineups: x.partie().lineups, awayId: x.partie().awayId };
  const y = start((s) => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, kopie); });
  const leute = M.lobbyHeute(y.s, y.s.rlhu, 3), ids = [];
  for (let w; (w = M.wahl(leute, ICH, ids)).dran != null;) ids.push(w.frei[0].id);
  assert.deepEqual(y.tu({ art: 'mans-start', n: 3, runde: 1, meine: ids }), { ok: true });
  const fx = y.s.fixtures.find((f) => f.rlhu === 'm1');
  assert.deepEqual({ lineups: fx.lineups, awayId: fx.awayId }, meine);
});

// ---- Special cases ----
test('another club in the same region changes nothing, another region has other people', () => {
  const x = bereit();
  Object.assign(x.m.tab[ICH][2], [1300, 4, 2, 6]);
  x.los(3);
  const leute = Object.keys(x.m.tab).length;
  x.s.userTeamId = 14;
  spieler(x.s, ICH).teamId = 14;
  x.weiter();
  assert.deepEqual([x.m.region, x.m.offen, x.mmr(3), Object.keys(x.m.tab).length], ['sam', null, 1300, leute], 'the open round is gone without a penalty');
  assert.equal(x.s.fixtures.some((f) => f.rlhu), false);
  x.s.userTeamId = 10;
  spieler(x.s, ICH).teamId = 10;
  x.weiter();
  assert.deepEqual([x.m.region, x.mmr(3)], ['eu', 1300]);
  assert.deepEqual(Object.keys(x.m.tab).map(Number), [ICH, 30, 31, 32, 33, 34, 35]);
});

test('a round that was left open without the add-on costs nothing', () => {
  const x = bereit();
  x.los(3);
  x.s.currentDate = '2028-02-25';
  x.engine.nextUserSeries(x.s, x.rand);
  assert.deepEqual([x.m.offen, x.mmr(3), x.s.fixtures.some((f) => f.rlhu)], [null, 1000, false]);
});

test('the jump to the next season keeps the ranking going', () => {
  const x = bereit();
  Object.assign(x.m.tab[ICH][2], [1400, 12, 2, 20]);
  x.bis('2028-09-18');
  x.engine.startNextSeason(x.s, x.rand);
  assert.equal(x.s.currentDate, '2028-10-01');
  assert.deepEqual([x.m.heute, x.m.monat], ['2028-10-01', '2028-10']);
  assert.deepEqual(x.logs, []);
});

test('the overlay in the game names the mode', () => {
  const x = bereit();
  x.los(2);
  assert.equal(x.scorebug.specFor({ state: x.s, fx: x.partie() }).header[0], '4 MANS');
});
