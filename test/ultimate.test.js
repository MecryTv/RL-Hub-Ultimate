'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const { aktivieren } = require('../addon/ultimate.js');
const { laufend, ICH, MEIN } = require('./laufend.js');

const worte = require('../addon/sprachen.json');
const spieler = (s, id) => s.players.find((p) => p.id === id);

// Small stand-in for the hub's engine. Like the real one it changes form, followers, statistics and posts after a series.
function umgebung() {
  const rufe = { geladen: 0, saison: 0 };
  const offen = (s) => s.fixtures.find((f) => !f.played && f.date <= s.currentDate && (f.homeId === s.userTeamId || f.awayId === s.userTeamId)) || null;
  const serie = (s, fx, wir, rand) => {
    rand();
    const daheim = fx.homeId === s.userTeamId, ids = fx.lineups ? [fx.lineups[fx.homeId], fx.lineups[fx.awayId]] : [[ICH, 5, 6], [20, 21, 22]];
    fx.games.push({ homeLines: ids[0].map((id) => ({ id, goals: 1 })), awayLines: ids[1].map((id) => ({ id, goals: 0 })) });
    if (daheim === wir) fx.homeWins++; else fx.awayWins++;
    for (const id of ids.flat()) { const p = spieler(s, id); p.intl = p.intl || { caps: 0, stats: { games: 0 } }; p.intl.stats.games++; }
    if (Math.max(fx.homeWins, fx.awayWins) <= fx.bestOf / 2) return;
    fx.played = true;
    for (const id of ids.flat()) {
      const p = spieler(s, id);
      p.form++; p.followers += 500; p.strengthProgress += 0.1; p.rating += 1; p.potential += 1; p.morale += 5; p.season.games++;
      p.ratingExact = p.rating + 0.5; p.formLossCarry = 1; p.benchedRun = 2; p.duels = { wins: 1 };
    }
    s.news.unshift({ headline: 'hub' });
    s.social.posts.unshift({ id: s.nextId++, text: 'gg' });
    s.social.prompt = { fixtureId: fx.id };
  };
  const engine = {
    advance: (s, rand, wie) => {
      for (let i = 0; i < (wie === 'next' ? 200 : 1); i++) {
        if (offen(s)) return { stopped: 'matchday', fixtureId: offen(s).id };
        s.currentDate = R.plusTage(s.currentDate, 1);
        if (offen(s)) return { stopped: 'matchday', fixtureId: offen(s).id };
        if (s.currentDate >= '2028-09-18') return { stopped: 'season-end' };
      }
      return { stopped: 'day' };
    },
    nextUserSeries: (s) => { s.currentDate = R.plusTage(s.currentDate, rufe.springen || 0); return null; },
    startNextSeason: (s) => { rufe.saison++; s.season++; s.currentDate = '2028-10-01'; s.fixtures = []; return ''; },
    setDayNote: (s, tag, text) => (s.notes = { ...s.notes, [tag]: text }, { ok: true }),
    applyUserResult: (s, fx, r, rand) => { serie(s, fx, r.wir, rand); fx.userPlayed = true; return { seriesOver: fx.played }; },
    simulateFixture: (s, fx, rand) => { while (!fx.played) serie(s, fx, true, rand); },
    simulateNextGame: (s, fx, rand) => { serie(s, fx, true, rand); return fx.games.at(-1); },
    forfeitUserSeries: (s, fx) => { fx.played = fx.forfeited = true; fx.awayWins = 3; return true; },
    handleFor: (name) => name.toLowerCase(), talkBoostFor: () => 2, userLineup: () => [ICH, 5, 6], userSideId: (s) => s.userTeamId,
    grantXp: (s, n) => { spieler(s, ICH).strengthProgress += n / 1000; },
    postTweet: (s, text) => { s.social.posts.unshift({ id: s.nextId++, text, mine: true }); return { ok: true }; },
    pushNews: (s, rand, n) => { s.news.unshift(n); },
  };
  const talk = { boostFor: () => 2 };
  const kickoffCalls = { STRATS: ['delay', 'fake'], isLearned: (s, x) => !!(s.kickoffBook.gelernt || []).includes(x), learn: (s, x) => { (s.kickoffBook.gelernt ||= []).push(x); return { ok: true }; } };
  const scorebug = { specFor: ({ fx }) => ({ header: ['KICK OFF', `BEST OF ${fx.bestOf}`] }) };
  const i18n = { getLanguage: () => 'de' };
  const logs = [], gesichert = [];
  return { engine, talk, kickoffCalls, scorebug, i18n, worte, version: '0.2.0', sichern: (s) => gesichert.push(structuredClone(s)), log: (m) => logs.push(m), logs, gesichert, rufe };
}
function start(aenderung = () => {}) {
  const u = umgebung(), s = laufend();
  aenderung(s, u);
  const ur = { ...u.engine };
  aktivieren(u);
  const tu = (aktion) => u.engine.setDayNote(s, 'rlhu', JSON.stringify(aktion));
  const rand = () => 0.5;
  const weiter = (wie = 'day') => u.engine.advance(s, rand, wie);
  return { ...u, u, ur, s, tu, rand, weiter, plan: () => s.rlhu.plan };
}
// A request that is accepted in any case.
const sicher = (x, aktion) => { assert.deepEqual(x.tu(aktion), { ok: true }); const e = x.plan().at(-1); e.chance = 100; return e; };

test('nothing is written before the tab is opened', () => {
  const x = start();
  const vorher = JSON.stringify(x.s);
  x.weiter();
  x.s.currentDate = '2028-02-23';
  assert.equal(JSON.stringify(x.s), vorher);
  assert.equal(x.gesichert.length, 0);
  assert.deepEqual(x.engine.setDayNote(x.s, '2028-03-01', 'Zahnarzt'), { ok: true });
  assert.equal(x.s.notes['2028-03-01'], 'Zahnarzt');
});

test('first opening: one copy of the career, then everything the tab needs', () => {
  const x = start();
  assert.deepEqual(x.tu({ art: 'start' }), { ok: true });
  assert.equal(x.gesichert.length, 1);
  assert.equal(x.gesichert[0].rlhu, undefined, 'the copy is from before');
  const rl = x.s.rlhu;
  assert.equal(rl.abst, 30);
  assert.deepEqual(rl.rivalenListe, [30, 31], 'two per club at most');
  assert.equal(rl.rang[1].length > 3 && rl.rang[2].length > 3, true);
  assert.ok(rl.rang[1].some((z) => z.s + z.n > 0), 'the ranking already has a past');
  x.tu({ art: 'start' });
  assert.equal(x.gesichert.length, 1);
  x.s.rlhu.hub = '0.1.9';
  x.tu({ art: 'start' });
  assert.equal(x.gesichert.length, 2, 'again with a new hub version');
});

test('if the copy fails, nothing is written', () => {
  const x = start((s, u) => { u.sichern = () => { throw new Error('disk full'); }; });
  const a = x.tu({ art: 'start' });
  assert.equal(a.ok, false);
  assert.ok(a.error);
  assert.equal(x.s.rlhu, undefined);
});

test('a request is answered the next day, stops the advance and lands in the inbox', () => {
  const x = start();
  x.tu({ art: 'start' });
  const e = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  assert.equal(e.st, 'waiting');
  assert.deepEqual(x.weiter(), { stopped: 'rlhu' });
  assert.equal(x.s.currentDate, '2028-02-24');
  assert.equal(e.st, 'accepted');
  assert.match(x.s.inbox.at(-1).title, /Dachse/);
  const fx = x.s.fixtures.find((f) => f.rlhu === e.id);
  assert.deepEqual([fx.date, fx.kickoff, fx.teamSize, fx.bestOf, fx.lineups], ['2028-03-01', true, 3, 5, { [MEIN]: [ICH, 6, 5], 13: [20, 21, 22] }]);
  assert.deepEqual(x.weiter(), { stopped: 'day' });
  assert.deepEqual(x.weiter('next'), { stopped: 'matchday', fixtureId: fx.id });
  assert.equal(x.s.currentDate, '2028-03-01');
});

test('declined with another day: one click accepts it', () => {
  const x = start();
  x.tu({ art: 'start' });
  const e = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  e.chance = 0;
  while (!R.antwort(x.s, x.s.rlhu, e).ersatz) e.id++;
  x.weiter();
  assert.equal(e.st, 'declined');
  assert.ok(e.ersatz > '2028-03-01');
  assert.ok(!x.s.fixtures.some((f) => f.rlhu));
  assert.deepEqual(x.tu({ art: 'ersatz', id: e.id }), { ok: true });
  assert.deepEqual([e.st, e.tag], ['accepted', x.s.fixtures.at(-1).date]);
  assert.equal(x.tu({ art: 'ersatz', id: e.id }).ok, false);
});

test('another day: possible until the day before, not if the day is taken by now', () => {
  const x = start();
  x.tu({ art: 'start' });
  const e = { id: 50, art: 'scrim', st: 'declined', gegner: 13, meinClub: MEIN, tag: '2028-02-25', ersatz: '2028-02-29', bo: 5, fokus: 'team', chance: 50 };
  x.plan().push(e);
  const anderer = sicher(x, { art: 'scrim', club: 14, tag: '2028-02-29', bo: 5, fokus: 'team' });
  x.s.currentDate = x.s.rlhu.heute = '2028-02-28';
  assert.equal(x.tu({ art: 'ersatz', id: 50 }).ok, false, 'taken');
  anderer.st = 'cancelled';
  x.s.currentDate = '2028-02-29';
  assert.equal(x.tu({ art: 'ersatz', id: 50 }).ok, false, 'too late');
  x.s.currentDate = '2028-02-28';
  assert.deepEqual(x.tu({ art: 'ersatz', id: 50 }), { ok: true });
});

test('invalid requests are refused and change nothing', () => {
  const x = start();
  assert.equal(x.tu({ art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' }).ok, false, 'before the first opening');
  x.tu({ art: 'start' });
  const gut = { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' }, show = { art: 'show', ids: [30], partner: null, tag: '2028-03-01', bo: 7 };
  for (const falsch of [{ ...gut, club: 10 }, { ...gut, club: MEIN }, { ...gut, club: 16 }, { ...gut, bo: 4 }, { ...gut, fokus: 'x' }, { ...gut, tag: '2028-03-04' }, { ...gut, tag: 'x' }, { ...show, ids: [5] }, { ...show, ids: [40] }, { ...show, ids: [30, 31] }, { ...show, ids: [] }, { ...show, bo: 3 }, { ...show, ids: [30, 33], partner: 6 }, { ...show, ids: [30, 31], partner: 20 }, { art: 'weg', id: 99 }, { art: 'hype', id: 1, was: 'ank' }, { art: 'quatsch' }]) {
    const a = x.tu(falsch);
    assert.equal(a.ok, false, JSON.stringify(falsch));
    assert.ok(typeof a.error === 'string' && a.error);
  }
  assert.equal(x.engine.setDayNote(x.s, 'rlhu', '{kaputt').ok, false);
  assert.deepEqual(x.plan(), []);
});

function gespielteSerie(aktion, siege, selbst = true) {
  const x = start((s) => { s.kickoffBook.gelernt = ['delay']; });
  x.tu({ art: 'start' });
  const e = sicher(x, aktion);
  x.weiter('next');
  x.weiter('next');
  const fx = x.s.fixtures.find((f) => f.rlhu === e.id);
  assert.equal(x.s.currentDate, e.tag);
  const vorher = structuredClone(x.s);
  if (selbst) siege.forEach((wir) => x.engine.applyUserResult(x.s, fx, { wir }, x.rand));
  else x.engine.simulateFixture(x.s, fx, x.rand);
  return { ...x, e, fx, vorher };
}
// Everything apart from the given places has to be the same as before.
function gleichBisAuf(x, felder) {
  const ohne = (s) => { const k = structuredClone(s); for (const f of [...felder, 'rlhu', 'fixtures', 'nextId', 'inbox']) delete k[f]; return k; };
  assert.deepEqual(ohne(x.s), ohne(x.vorher));
}

test('after a scrim only the rewards are left', () => {
  const x = gespielteSerie({ art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'kick' }, [true, false, true, false, false]);
  assert.equal(x.fx.played, true);
  assert.equal(x.e.st, 'played');
  assert.deepEqual(x.e.ergebnis, { wir: 2, sie: 3, selbst: true, gewonnen: false });
  assert.equal(x.s.rlhu.abst, 36);
  assert.deepEqual(x.s.rlhu.wissen[13], { wir: 20, sie: 20, zuletzt: '2028-03-01' });
  assert.deepEqual(x.s.kickoffBook.gelernt, ['delay', 'fake']);
  assert.equal(spieler(x.s, ICH).strengthProgress, 0.6);
  spieler(x.s, ICH).strengthProgress = 0.5;
  gleichBisAuf(x, ['kickoffBook']);
  assert.equal(x.s.inbox.length, x.vorher.inbox.length + 1);
});

test('a simulated scrim counts half and does not use the numbers of the hub', () => {
  let gezogen = 0;
  const x = start();
  x.tu({ art: 'start' });
  const e = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  x.weiter('next'); x.weiter('next');
  const fx = x.s.fixtures.find((f) => f.rlhu === e.id);
  x.engine.simulateFixture(x.s, fx, () => { gezogen++; return 0.5; });
  assert.equal(x.s.rlhu.abst, 36);
  assert.equal(e.ergebnis.selbst, false);
  assert.equal(gezogen, 0);
  x.engine.simulateFixture(x.s, x.s.fixtures.find((f) => f.id === 99), () => { gezogen++; return 0.5; });
  assert.ok(gezogen > 0, 'the hub\'s own matches are left alone');
});

test('after a won showmatch: followers, money, ranking, rivalry, posts and news', () => {
  const x = gespielteSerie({ art: 'show', ids: [31], partner: null, tag: '2028-03-01', bo: 5 }, [true, true, true]);
  const ertrag = R.showErtrag(x.vorher, x.vorher.rlhu, x.vorher.rlhu.plan[0], true);
  const ich = spieler(x.s, ICH), alt = spieler(x.vorher, ICH);
  assert.equal(ich.followers, alt.followers + ertrag.sieg.follower);
  assert.equal(x.s.wallet.balance, x.vorher.wallet.balance + ertrag.sieg.geld);
  assert.deepEqual([ich.form, ich.rating, ich.strengthProgress, ich.intl], [alt.form, alt.rating, alt.strengthProgress, undefined]);
  assert.equal(spieler(x.s, 31).followers, spieler(x.vorher, 31).followers + 500, 'the opponent keeps what the hub gives');
  assert.equal(x.s.rlhu.extra[31], 2.5);
  assert.deepEqual(x.s.rlhu.shows, [{ ids: [31], tag: '2028-03-01', wir: 3, sie: 0, a: 3, b: 0 }]);
  assert.ok(R.rangPlatz(x.s.rlhu.rang[1]) <= R.rangPlatz(x.vorher.rlhu.rang[1]));
  assert.equal(x.s.social.posts.length, 1);
  assert.ok(x.s.social.prompt);
  assert.match(x.s.news[0].headline, /A2/);
  assert.deepEqual(x.e.ertrag, { follower: ertrag.sieg.follower, geld: ertrag.sieg.geld, zuschauer: ertrag.zuschauer });
});

test('rewards are booked once, even if the match is left and simulated to the end', () => {
  const x = start();
  x.tu({ art: 'start' });
  const e = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  x.weiter('next'); x.weiter('next');
  const fx = x.s.fixtures.find((f) => f.rlhu === e.id);
  x.engine.applyUserResult(x.s, fx, { wir: true }, x.rand);
  assert.equal(x.s.rlhu.abst, 30);
  assert.deepEqual(x.weiter(), { stopped: 'matchday', fixtureId: fx.id }, 'the day does not end before the series does');
  x.engine.simulateNextGame(x.s, fx, x.rand);
  x.engine.simulateFixture(x.s, fx, x.rand);
  assert.equal(x.s.rlhu.abst, 42);
  x.engine.simulateFixture(x.s, fx, x.rand);
  x.engine.nextUserSeries(x.s, x.rand, fx.id);
  x.weiter();
  assert.equal(x.s.rlhu.abst, 42);
  assert.equal(x.s.fixtures.some((f) => f.rlhu), false, 'gone the next day');
  assert.equal(x.plan().length, 1);
});

test('a forfeited scrim brings nothing', () => {
  const x = start();
  x.tu({ art: 'start' });
  const e = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  x.weiter('next'); x.weiter('next');
  x.engine.forfeitUserSeries(x.s, x.s.fixtures.find((f) => f.rlhu === e.id), x.rand);
  assert.deepEqual([e.st, x.s.rlhu.abst], ['cancelled', 30]);
});

test('withdrawing is free, cancelling costs something, not possible on the day itself', () => {
  const x = start();
  x.tu({ art: 'start' });
  const a = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  assert.deepEqual(x.tu({ art: 'weg', id: a.id }), { ok: true });
  assert.deepEqual([a.st, x.s.rlhu.strafe], ['cancelled', {}]);
  const b = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  const c = sicher(x, { art: 'show', ids: [30], partner: null, tag: '2028-03-02', bo: 7 });
  x.weiter();
  assert.equal(x.s.fixtures.filter((f) => f.rlhu).length, 2);
  x.tu({ art: 'weg', id: b.id });
  assert.equal(x.s.rlhu.strafe[13], '2028-03-25');
  const vorher = spieler(x.s, ICH).followers;
  x.tu({ art: 'weg', id: c.id });
  assert.equal(spieler(x.s, ICH).followers, Math.round(vorher * 0.99));
  assert.equal(x.s.fixtures.some((f) => f.rlhu), false);
  const d = sicher(x, { art: 'scrim', club: 14, tag: '2028-02-26', bo: 5, fokus: 'team' });
  x.weiter(); x.weiter();
  assert.equal(x.s.currentDate, d.tag);
  assert.equal(x.tu({ art: 'weg', id: d.id }).ok, false);
});

test('hype: one action a day, each once, only after the acceptance', () => {
  const x = start();
  x.tu({ art: 'start' });
  const e = sicher(x, { art: 'show', ids: [31], partner: null, tag: '2028-03-01', bo: 7 });
  assert.equal(x.tu({ art: 'hype', id: e.id, was: 'ank' }).ok, false);
  x.weiter();
  const posts = x.s.social.posts.length;
  assert.deepEqual(x.tu({ art: 'hype', id: e.id, was: 'ank' }), { ok: true });
  assert.equal(R.hype(e), 35);
  assert.equal(x.s.social.posts.length, posts + 1);
  assert.equal(x.tu({ art: 'hype', id: e.id, was: 'wort' }).ok, false, 'one a day');
  x.weiter();
  assert.equal(x.tu({ art: 'hype', id: e.id, was: 'ank' }).ok, false, 'each once');
  assert.deepEqual(x.tu({ art: 'hype', id: e.id, was: 'wort' }), { ok: true });
  assert.equal(x.s.rlhu.extra[31], 1.25);
  x.weiter();
  const p = spieler(x.s, ICH).strengthProgress;
  x.tu({ art: 'hype', id: e.id, was: 'stream' });
  assert.equal(spieler(x.s, ICH).strengthProgress.toFixed(3), (p + 0.05).toFixed(3));
  x.weiter('next');
  assert.equal(x.tu({ art: 'hype', id: e.id, was: 'clip' }).ok, false, 'not on the day itself');
});

test('changing clubs cancels scrims and keeps a 1v1 playable', () => {
  const x = start();
  x.tu({ art: 'start' });
  x.s.rlhu.abst = 80;
  x.s.rlhu.wissen = { 13: { wir: 90, sie: 90, zuletzt: '2028-02-20' } };
  const a = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  const b = sicher(x, { art: 'show', ids: [31], partner: null, tag: '2028-03-02', bo: 7 });
  x.weiter();
  Object.assign(x.s, { userTeamId: 14 });
  spieler(x.s, ICH).teamId = 14;
  x.s.teams.find((t) => t.id === MEIN).playerIds = [5, 6, 8];
  x.s.teams.find((t) => t.id === 14).playerIds = [23, 24, 25, ICH];
  x.weiter();
  assert.deepEqual([a.st, a.grund], ['cancelled', 'club']);
  assert.deepEqual([x.s.rlhu.abst, x.s.rlhu.wissen], [30, {}]);
  const fx = x.s.fixtures.filter((f) => f.rlhu);
  assert.equal(fx.length, 1);
  assert.deepEqual([fx[0].homeId, fx[0].lineups], [14, { 14: [ICH], 10: [31] }]);
  assert.equal(b.st, 'accepted');
  assert.deepEqual(x.weiter('next'), { stopped: 'matchday', fixtureId: fx[0].id });
});

test('a change on the day itself does not block the calendar', () => {
  const x = start();
  x.tu({ art: 'start' });
  const a = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  x.weiter('next'); x.weiter('next');
  assert.equal(x.s.currentDate, '2028-03-01');
  spieler(x.s, 5).absence = { until: '2028-03-20' };
  spieler(x.s, 6).absence = { until: '2028-03-20' };
  assert.deepEqual(x.weiter(), { stopped: 'rlhu' });
  assert.deepEqual([a.st, a.grund], ['cancelled', 'lineup']);
  assert.equal(x.s.fixtures.some((f) => f.rlhu), false);
});

test('line-ups and the club of the opponent follow the changes before the match', () => {
  const x = start();
  x.tu({ art: 'start' });
  const a = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  const b = sicher(x, { art: 'show', ids: [31], partner: null, tag: '2028-03-02', bo: 7 });
  x.weiter();
  spieler(x.s, 6).absence = { until: '2028-03-20' };
  spieler(x.s, 31).teamId = 11;
  x.s.teams.find((t) => t.id === 10).playerIds = [30, 32];
  x.s.teams.find((t) => t.id === 11).playerIds = [33, 34, 35, 31];
  x.weiter();
  const von = (e) => x.s.fixtures.find((f) => f.rlhu === e.id);
  assert.deepEqual(von(a).lineups[MEIN], [ICH, 5, 8]);
  assert.deepEqual([von(b).awayId, von(b).lineups[11]], [11, [31]]);
});

test('days the hub skips on its own are caught up', () => {
  const x = start();
  x.tu({ art: 'start' });
  const e = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-07', bo: 5, fokus: 'team' });
  x.rufe.springen = 3;
  x.engine.nextUserSeries(x.s, x.rand, 1);
  assert.equal(e.st, 'accepted');
  assert.equal(x.s.rlhu.heute, '2028-02-26');
});

test('posts make rivals, and cool down again', () => {
  const x = start();
  const post = (mehr) => x.s.social.posts.unshift({ id: x.s.nextId++, date: x.s.currentDate, kind: 'player', ...mehr });
  post({ authorId: 33, targetId: ICH, tone: 'callout' });
  x.tu({ art: 'start' });
  assert.equal(x.s.rlhu.zoff[33], 1.5, 'older posts count from the start');
  for (let i = 0; i < 4; i++) post({ authorId: ICH, mine: true, text: '@b1 check the scoreboard', tone: 'callout' });
  x.weiter();
  assert.equal(x.s.rlhu.zoff[33], 9.5);
  assert.ok(x.s.rlhu.rivalenListe.includes(33));
  x.weiter();
  assert.equal(x.s.rlhu.zoff[33], 9.5, 'every post only once');
  for (let i = 0; i < 4; i++) post({ authorId: ICH, mine: true, text: '@b1 again', tone: 'callout' });
  x.weiter();
  assert.equal(x.s.rlhu.zoff[33], 10, 'posts alone are limited');
  while (x.s.currentDate < '2028-02-28') x.weiter();
  assert.equal(x.s.rlhu.zoff[33], 9, 'ten percent less every Monday');
  post({ authorId: 20, targetId: ICH, tone: 'respect' });
  x.weiter();
  assert.equal(x.s.rlhu.zoff[20], undefined, 'kind words alone do nothing');
});

test('no second showmatch against the same person during the break', () => {
  const x = gespielteSerie({ art: 'show', ids: [31], partner: null, tag: '2028-03-01', bo: 5 }, [true, true, true]);
  assert.equal(x.tu({ art: 'show', ids: [31], partner: null, tag: '2028-03-15', bo: 5 }).ok, false);
  assert.equal(x.tu({ art: 'show', ids: [30, 31], partner: 6, tag: '2028-03-15', bo: 5 }).ok, false);
  assert.equal(x.tu({ art: 'show', ids: [33], partner: null, tag: '2028-03-15', bo: 5 }).ok, true);
  Object.assign(x.plan().at(-1), { gegner: [31], st: 'declined', ersatz: '2028-03-16' });
  assert.equal(x.tu({ art: 'ersatz', id: x.plan().at(-1).id }).ok, false);
});

test('no second date with the same person while one is open', () => {
  const x = start();
  x.tu({ art: 'start' });
  assert.equal(x.tu({ art: 'show', ids: [31], partner: null, tag: '2028-03-01', bo: 5 }).ok, true);
  assert.ok(!R.angebote(x.s, x.s.rlhu, 2).some((a) => a.ids.includes(31)));
  assert.equal(x.tu({ art: 'show', ids: [30, 31], partner: 6, tag: '2028-03-15', bo: 5 }).ok, false);
  assert.equal(x.tu({ art: 'show', ids: [31], partner: null, tag: '2028-03-15', bo: 5 }).ok, false);
  x.tu({ art: 'weg', id: x.plan()[0].id });
  assert.equal(x.tu({ art: 'show', ids: [30, 31], partner: 6, tag: '2028-03-15', bo: 5 }).ok, true);
});

test('a save from the first dev version gets the new fields', () => {
  const x = start();
  x.tu({ art: 'start' });
  const rl = x.s.rlhu;
  Object.assign(rl, { v: 1, rivale: 30, abst: 77 });
  delete rl.zoff; delete rl.postBis; delete rl.rivalenListe;
  x.weiter();
  assert.deepEqual([rl.v, rl.rivale, rl.abst, rl.rivalenListe, rl.zoff], [2, undefined, 77, [30, 31], {}]);
  rl.v = 1;
  assert.deepEqual(x.tu({ art: 'start' }), { ok: true });
  assert.equal(rl.v, 2, 'opening the tab is enough as well');
});

test('a new hub version: a copy before the first write, even if the tab stays closed', () => {
  const x = start();
  x.tu({ art: 'start' });
  sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  x.s.rlhu.hub = '0.1.0';
  x.weiter();
  assert.equal(x.gesichert.length, 2);
  assert.equal(x.gesichert[1].fixtures.some((f) => f.rlhu), false, 'the copy is from before the answer');
  assert.equal(x.s.rlhu.hub, '0.2.0');
  x.weiter();
  assert.equal(x.gesichert.length, 2);
});

test('a new hub version without a copy: nothing of ours is written until it works', () => {
  let voll = false, versuche = 0;
  const x = start((s, u) => { u.sichern = () => { versuche++; if (voll) throw new Error('disk full'); }; });
  x.tu({ art: 'start' });
  const a = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  x.s.rlhu.hub = '0.1.0';
  voll = true;
  versuche = 0;
  const vorher = JSON.stringify(x.s.rlhu);
  assert.deepEqual([x.weiter(), x.weiter()], [{ stopped: 'day' }, { stopped: 'day' }]);
  assert.equal(JSON.stringify(x.s.rlhu), vorher);
  assert.equal(versuche, 1, 'does not try again on every call');
  assert.equal(x.tu({ art: 'weg', id: a.id }).ok, false);
  assert.equal(x.tu({ art: 'start' }).ok, false);
  voll = false;
  assert.deepEqual(x.tu({ art: 'start' }), { ok: true });
  x.weiter();
  assert.notEqual(a.st, 'waiting');
});

test('after changing clubs the new team mates are known', () => {
  const x = start();
  x.tu({ art: 'start' });
  Object.assign(x.s, { userTeamId: 14 });
  spieler(x.s, ICH).teamId = 14;
  x.s.teams.find((t) => t.id === MEIN).playerIds = [5, 6, 8];
  x.s.teams.find((t) => t.id === 14).playerIds = [23, 24, 25, ICH];
  x.weiter();
  assert.deepEqual([x.s.rlhu.abst, x.s.rlhu.bekannt], [30, [23, 24]]);
});

test('a match left halfway is dropped when the club changes', () => {
  const x = start();
  x.tu({ art: 'start' });
  const a = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  x.weiter('next'); x.weiter('next');
  x.engine.applyUserResult(x.s, x.s.fixtures.find((f) => f.rlhu), { wir: true }, x.rand);
  x.weiter();
  assert.equal(a.st, 'accepted', 'stays open in the same club');
  Object.assign(x.s, { userTeamId: 14 });
  spieler(x.s, ICH).teamId = 14;
  x.s.teams.find((t) => t.id === 14).playerIds = [23, 24, 25, ICH];
  x.weiter();
  assert.deepEqual([a.st, a.grund], ['cancelled', 'club']);
  assert.equal(x.s.fixtures.some((f) => f.rlhu), false);
});

test('rewards are booked once, even if the hub simulates game by game through its own exports', () => {
  const x = start((s, u) => { u.engine.simulateFixture = (st, fx, rand) => { while (!fx.played) u.engine.simulateNextGame(st, fx, rand); }; });
  x.tu({ art: 'start' });
  sicher(x, { art: 'show', ids: [31], partner: null, tag: '2028-03-02', bo: 5 });
  x.weiter('next'); x.weiter('next');
  const e = x.plan()[0], geld = x.s.wallet.balance;
  x.engine.simulateFixture(x.s, x.s.fixtures.find((f) => f.rlhu), x.rand);
  assert.equal(e.st, 'played');
  assert.equal(x.s.wallet.balance - geld, e.ertrag.geld);
  assert.equal(x.s.rlhu.shows.length, 1);
});

test('other ways of advancing reach the hub unchanged', () => {
  const arten = [];
  const x = start((s, u) => { const { advance } = u.engine; u.engine.advance = (st, rand, wie) => { arten.push(wie); return advance(st, rand, wie); }; });
  x.tu({ art: 'start' });
  x.weiter('week'); x.weiter('day');
  assert.deepEqual(arten, ['week', 'day']);
});

test('no requests on a tournament day', () => {
  const x = start();
  x.tu({ art: 'start' });
  x.s.currentDate = '2028-03-04';
  assert.equal(x.tu({ art: 'scrim', club: 13, tag: '2028-03-15', bo: 5, fokus: 'team' }).ok, false);
  assert.equal(x.plan().length, 0);
});

test('weekly work: chemistry, knowledge, ranking', () => {
  const x = start();
  x.tu({ art: 'start' });
  Object.assign(x.s.rlhu, { abst: 50, wissen: { 13: { wir: 60, sie: 30, zuletzt: '2028-02-10' }, 14: { wir: 60, sie: 30, zuletzt: '2028-02-20' } } });
  const bis = (tag) => { while (x.s.currentDate < tag) x.weiter(); };
  const spiele = () => x.s.rlhu.rang[1].reduce((n, z) => n + z.s + z.n, 0);
  const vorher = spiele();
  bis('2028-02-28');
  assert.equal(x.s.rlhu.abst, 50, 'the week of the major costs nothing');
  bis('2028-03-06');
  assert.equal(x.s.rlhu.abst, 50, 'the week with the 1v1 Open neither');
  assert.deepEqual(x.s.rlhu.wissen[13], { wir: 50, sie: 20, zuletzt: '2028-02-10' });
  assert.equal(x.s.rlhu.wissen[14].wir, 60);
  x.s.duels.events = [];
  bis('2028-03-13');
  bis('2028-03-20');
  assert.equal(x.s.rlhu.abst, 40, 'two full free weeks without a scrim');
  assert.equal(spiele() - vorher, 8);
});

test('the week the tab was opened in is not a full week and costs nothing', () => {
  const x = start();
  x.s.duels.events = [];
  x.s.currentDate = '2028-03-05';
  x.tu({ art: 'start' });
  x.weiter();
  assert.equal(x.s.rlhu.abst, 30);
  while (x.s.currentDate < '2028-03-13') x.weiter();
  assert.equal(x.s.rlhu.abst, 25);
});

test('a new starter in an RLCS match costs chemistry once', () => {
  const x = start();
  x.tu({ art: 'start' });
  x.s.rlhu.abst = 60;
  const rlcs = (ids) => { const f = { id: x.s.nextId++, eventId: 204, date: x.s.currentDate, homeId: MEIN, awayId: 13, played: true, bestOf: 1, homeWins: 1, awayWins: 0, games: [{ homeLines: ids.map((id) => ({ id })), awayLines: [] }] }; x.s.fixtures.push(f); x.weiter(); };
  rlcs([ICH, 5, 6]);
  assert.equal(x.s.rlhu.abst, 60);
  rlcs([ICH, 5, 8]);
  assert.equal(x.s.rlhu.abst, 45);
  rlcs([ICH, 5, 6]);
  rlcs([ICH, 5, 8]);
  assert.equal(x.s.rlhu.abst, 45);
});

test('the strength bonus reaches simulated and played RLCS matches', () => {
  const x = start();
  const fx = x.s.fixtures.find((f) => f.id === 99);
  assert.equal(x.talk.boostFor(fx, 5), 2, 'unchanged without the tab');
  x.tu({ art: 'start' });
  x.s.rlhu.abst = 90;
  assert.deepEqual([x.talk.boostFor(fx, 5), x.engine.talkBoostFor(fx, 5), x.talk.boostFor(fx, 20)], [5, 5, 2]);
  assert.equal(x.talk.boostFor({ ...fx }, 5), 2, 'a match that is not from this career');
});

test('another career: bonus and daily work use the new one', () => {
  const x = start();
  x.tu({ art: 'start' });
  x.s.rlhu.abst = 90;
  const zweite = laufend();
  x.engine.advance(zweite, x.rand, 'day');
  assert.equal(zweite.rlhu, undefined);
  assert.equal(x.talk.boostFor(zweite.fixtures[2], 5), 2);
  x.engine.userSideId(x.s, x.s.fixtures[2]);
  assert.equal(x.talk.boostFor(x.s.fixtures[2], 5), 5);
});

test('new season: open dates are dropped with a message', () => {
  const x = start();
  x.tu({ art: 'start' });
  const e = sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  x.weiter();
  const post = x.s.inbox.length;
  x.engine.startNextSeason(x.s, x.rand);
  assert.deepEqual([e.st, e.grund], ['cancelled', 'season']);
  assert.equal(x.s.inbox.length, post + 1);
  assert.equal(x.s.rlhu.heute, '2028-10-01');
});

test('old entries are cleaned up', () => {
  const x = start();
  x.tu({ art: 'start' });
  for (let i = 0; i < 80; i++) x.plan().push({ id: 100 + i, art: 'scrim', st: 'played', tag: R.plusTage('2027-01-01', i), gegner: 13, bo: 5 });
  x.weiter();
  assert.equal(x.plan().length, 50);
  assert.equal(x.plan()[0].id, 130);
});

test('the score bug names the competition', () => {
  const x = start();
  x.tu({ art: 'start' });
  x.plan().push({ id: 1, art: 'scrim', st: 'accepted', tag: '2028-03-01' }, { id: 2, art: 'show', st: 'accepted', tag: '2028-03-02' });
  const kopf = (rlhu) => x.scorebug.specFor({ state: x.s, fx: { rlhu, bestOf: 5 } }).header;
  assert.deepEqual(kopf(1), ['SCRIM', 'BEST OF 5']);
  assert.deepEqual(kopf(2), ['FEER SHOWMATCH', 'BEST OF 5']);
  assert.deepEqual(kopf(undefined), ['KICK OFF', 'BEST OF 5']);
});

test('an error in the daily work does not stop the hub', () => {
  const x = start();
  x.tu({ art: 'start' });
  x.s.rlhu.rang = null;
  x.s.currentDate = '2028-02-27';
  assert.deepEqual(x.weiter(), { stopped: 'day' });
  assert.equal(x.s.currentDate, '2028-02-28');
  assert.ok(x.logs.length > 0);
});

test('every missing function turns the feature off without touching the others', () => {
  for (const [teil, namen] of Object.entries({ engine: ['advance', 'nextUserSeries', 'startNextSeason', 'setDayNote', 'applyUserResult', 'simulateFixture', 'simulateNextGame', 'forfeitUserSeries', 'talkBoostFor', 'userSideId', 'grantXp', 'postTweet', 'pushNews'], talk: ['boostFor'], kickoffCalls: ['learn', 'isLearned'], scorebug: ['specFor'] })) {
    for (const name of namen) {
      const u = umgebung();
      delete u[teil][name];
      const vorher = { ...u.engine };
      assert.throws(() => aktivieren(u), new RegExp(name));
      assert.deepEqual(u.engine, vorher);
    }
  }
});
