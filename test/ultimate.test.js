'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const { aktivieren } = require('../addon/ultimate.js');
const { laufend, ICH, MEIN } = require('./laufend.js');

const { start, sicher, ohnePartner, spieler, umgebung } = require('./umgebung.js');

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

test('our messages follow the language of the hub, also after loading', () => {
  const x = start();
  x.tu({ art: 'start' });
  ohnePartner(x);
  sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  x.weiter();
  const m = x.s.inbox.at(-1), zeige = (i18n) => [i18n.localize(m.title), i18n.localize(m.body)];
  assert.deepEqual([m.title, m.body], ['Scrim: Dachse sagt zu', 'Mi., 1. März, Best of 5. Steht in deinem Kalender.']);
  assert.deepEqual(zeige(x.u.i18n), [m.title, m.body], 'the hub does not touch it');
  x.rufe.sprache = 'es';
  const spanisch = zeige(x.u.i18n);
  assert.match(spanisch[1], /1 de marzo/);
  assert.doesNotMatch(spanisch.join(), /hub:|März|sagt/);
  assert.equal(x.u.i18n.localize('Salary: $38K'), 'hub: Salary: $38K', 'the texts of the hub stay its own');
  // The same career in a new session of the hub.
  const neu = umgebung(), geladen = JSON.parse(JSON.stringify(x.s));
  aktivieren(neu);
  neu.rufe.sprache = 'es';
  neu.engine.userSideId(geladen, geladen.fixtures[0]);
  assert.deepEqual(zeige(neu.i18n), spanisch);
});

test('numbers, money and every sentence of a message change with the language', () => {
  const x = start();
  x.tu({ art: 'start' });
  ohnePartner(x);
  const e = sicher(x, { art: 'show', ids: [31], partner: null, tag: '2028-03-01', bo: 5 });
  x.weiter();
  x.engine.simulateFixture(x.s, x.s.fixtures.find((f) => f.rlhu === e.id), x.rand);
  const m = x.s.inbox.at(-1), n = x.s.news[0], zeige = (text) => x.u.i18n.localize(text), zahl = (l, wert) => new Intl.NumberFormat(l).format(wert);
  assert.equal(m.body, `${zahl('de', e.ertrag.zuschauer)} Zuschauer, ${zahl('de', e.ertrag.follower)} neue Follower und $${zahl('de', e.ertrag.geld)}.`);
  assert.equal(zeige(m.body), m.body, 'the hub would make the comma a second "und"');
  x.rufe.sprache = 'en';
  assert.equal(zeige(m.body), `${zahl('en', e.ertrag.zuschauer)} viewers, ${zahl('en', e.ertrag.follower)} new followers and $${zahl('en', e.ertrag.geld)}.`);
  assert.match(zeige(n.headline), /the Feer showmatch against A2/);
  assert.match(zeige(n.body), /people watched the best of 5\./);
  x.rufe.sprache = 'de';
  x.s.wallet.balance = 90000;
  x.s.trust = 90;
  assert.deepEqual(x.tu({ art: 'camp', montag: R.campWochen(x.s, x.s.rlhu).find((w) => !w.grund).montag, ort: 0 }), { ok: true });
  x.s.userTeamId = 13;
  x.weiter();
  const camp = x.s.inbox.find((q) => q.title === 'Bootcamp fällt aus');
  x.rufe.sprache = 'en';
  assert.equal(zeige(camp.body), 'You have changed clubs. You get $5,000 back.');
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
  for (const falsch of [{ ...gut, club: 10 }, { ...gut, club: MEIN }, { ...gut, club: 16 }, { ...gut, bo: 4 }, { ...gut, fokus: 'x' }, { ...gut, tag: '2028-03-04' }, { ...gut, tag: 'x' }, { ...show, ids: [5] }, { ...show, ids: [40] }, { ...show, ids: [30, 31] }, { ...show, ids: [] }, { ...show, bo: 4 }, { ...show, ids: [30, 33], partner: 6 }, { ...show, ids: [30, 31], partner: 20 }, { art: 'weg', id: 99 }, { art: 'hype', id: 1, was: 'ank' }, { art: 'quatsch' }]) {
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
  ohnePartner(x);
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
  ohnePartner(x);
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
  ohnePartner(x);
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
  assert.equal(x.tu({ art: 'weg', id: c.id }).ok, false, 'a showmatch needs a reason');
  x.tu({ art: 'weg', id: c.id, warum: 'technik' });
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
  ohnePartner(x);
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
  assert.deepEqual([rl.v, rl.rivale, rl.abst, rl.rivalenListe, rl.zoff], [R.STAND, undefined, 77, [30, 31], {}]);
  rl.v = 1;
  assert.deepEqual(x.tu({ art: 'start' }), { ok: true });
  assert.equal(rl.v, R.STAND, 'opening the tab is enough as well');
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
  ohnePartner(x);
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
  ohnePartner(x);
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
  ohnePartner(x);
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

// ---- Data of earlier versions, the new season ----
// What 0.2.0 has written: everything without partners, bootcamps, channel and staff.
const alt020 = (x) => { const rl = x.s.rlhu; Object.assign(rl, { v: 2 }); for (const k of ['partner', 'camp', 'campBonus', 'campEnde', 'camps', 'kopie', 'kanal', 'team']) delete rl[k]; return rl; };

test('a save from 0.2.0 keeps its dates, rivals and points and gets partners', () => {
  const x = start();
  x.tu({ art: 'start' });
  sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  const rl = alt020(x);
  Object.assign(rl, { zoff: { 33: 4 }, abst: 71 });
  const { v: _v, heute: _h, ...vorher } = structuredClone(rl);
  assert.deepEqual(x.tu({ art: 'start' }), { ok: true });
  const { v, heute, partner, camp, campBonus, campEnde, camps, kopie, kanal, team, ...nachher } = rl;
  assert.deepEqual(nachher, vorher);
  assert.deepEqual([v, kopie, camp, campBonus, campEnde, camps], [R.STAND, R.STAND, null, { rest: 0, events: [] }, null, 0]);
  assert.deepEqual([partner.ich.angebote.length, partner.club.angebote.length], [3, 3]);
});

test('the update makes one copy of the career from before, not one per call', () => {
  const x = start();
  x.tu({ art: 'start' });
  alt020(x);
  x.weiter(); x.weiter(); x.tu({ art: 'start' });
  assert.equal(x.gesichert.length, 2);
  assert.equal(x.gesichert[1].rlhu.partner, undefined);
  assert.ok(x.s.rlhu.partner);
});

test('an old save after a long time without the add-on: the first offers start today', () => {
  const x = start();
  x.tu({ art: 'start' });
  alt020(x);
  x.s.currentDate = '2028-04-23'; // 60 days later
  x.weiter();
  const { ich, club } = x.s.rlhu.partner;
  for (const o of [...ich.angebote, ...club.angebote]) assert.ok(o.tag >= '2028-04-23' && o.tag <= '2028-04-24' && o.ende <= '2028-10-31', `${o.k}: ${o.tag} to ${o.ende}`);
  const y = start();
  y.tu({ art: 'start' });
  alt020(y);
  y.s.currentDate = '2028-04-23';
  y.tu({ art: 'start' });
  const o = y.s.rlhu.partner.ich.angebote[0];
  assert.deepEqual(y.tu({ art: 'p-ja', k: o.k, stufe: 0 }), { ok: true });
  y.weiter();
  assert.equal(y.s.rlhu.partner.ich.plaetze.find(Boolean).ende, o.ende, 'what was signed stays');
});

test('a new season right after a long time without the add-on pays nothing for the missing months', () => {
  const x = start();
  x.tu({ art: 'start' });
  ohnePartner(x);
  const pt = x.s.rlhu.partner, geld = x.s.wallet.balance;
  const v = pt.ich.plaetze[0] = { k: 'flinqo', v: 'zuschauer', seit: '2028-02-23', ende: '2028-08-31', lohn: 4000, raten: 6, stufe: 1, ziel: { g: 'shows', n: 5 }, sicher: 0, start: 0, r: 0, st: 'laeuft' };
  x.s.currentDate = '2028-09-18';
  x.engine.startNextSeason(x.s);
  assert.deepEqual([x.s.currentDate, v.st, v.raten, x.s.wallet.balance - geld], ['2028-10-01', 'laeuft', 5, 4000], 'only October');
});

test('a fault during the first setup of the partners heals by itself', () => {
  const x = start();
  x.tu({ art: 'start' });
  const rl = alt020(x), { zufall } = R;
  R.zufall = () => { throw new Error('once'); };
  try { x.weiter(); } finally { R.zufall = zufall; }
  assert.deepEqual([rl.v, rl.partner], [2, undefined]);
  assert.match(x.logs.join(), /once/);
  x.weiter();
  assert.deepEqual([rl.v, rl.partner.ich.angebote.length], [R.STAND, 3]);
});

test('after a day with an older version contracts and a paid bootcamp are still there', () => {
  const x = start((s) => { s.wallet.balance = 100000; s.duels.events = []; });
  x.tu({ art: 'start' });
  const rl = x.s.rlhu, o = rl.partner.ich.angebote[0];
  x.tu({ art: 'p-ja', k: o.k, stufe: 1 });
  x.tu({ art: 'camp', montag: '2028-03-06', ort: 1 });
  rl.v = 2; // what 0.2.0 does with data it does not know
  x.weiter();
  assert.deepEqual([rl.v, rl.camp && rl.camp.montag, rl.partner.ich.plaetze.some((v) => v && v.k === o.k)], [R.STAND, '2028-03-06', true]);
});

test('joining a club between two days: the next action already knows it', () => {
  const x = start((s) => { s.wallet.balance = 100000; s.duels.events = []; });
  x.tu({ art: 'start' });
  const rl = x.s.rlhu;
  assert.ok(rl.partner.club.angebote.length);
  x.s.userTeamId = 14; spieler(x.s, ICH).teamId = 14; x.s.teams.find((c) => c.id === 14).playerIds.push(ICH);
  assert.deepEqual(x.tu({ art: 'camp', montag: '2028-03-06', ort: 1 }), { ok: true });
  assert.deepEqual([rl.clubId, rl.partner.club.angebote], [14, []]);
  x.weiter();
  assert.equal(rl.camp && rl.camp.montag, '2028-03-06', 'booked with the new club, so it takes place');
});

test('the matches of the last day of the season count, October is paid once', () => {
  const x = start();
  x.tu({ art: 'start' });
  ohnePartner(x);
  const pt = x.s.rlhu.partner;
  x.s.currentDate = x.s.rlhu.heute = pt.heute = '2028-09-18';
  pt.monat = '2028-09';
  pt.ich.plaetze[0] = { k: 'flinqo', v: 'zuschauer', seit: '2028-07-02', ende: '2028-12-31', lohn: 1000, raten: 3, stufe: 1, ziel: { g: 'tore', n: 5 }, sicher: 2, start: 0, r: 0, st: 'laeuft' };
  pt.ich.plaetze[1] = { k: 'nappalo', v: 'woche', seit: '2028-07-02', ende: '2028-09-30', lohn: 500, raten: 0, stufe: 0, ziel: { g: 'tore', n: 2 }, sicher: 0, start: 0, r: 0, st: 'laeuft' };
  x.s.fixtures.push({ id: 777, eventId: 206, date: '2028-09-18', homeId: MEIN, awayId: 10, bestOf: 1, played: true, homeWins: 1, awayWins: 0, games: [{ homeLines: [{ id: ICH, goals: 4 }], awayLines: [] }] });
  const geld = x.s.wallet.balance;
  x.engine.startNextSeason(x.s);
  assert.equal(x.s.currentDate, '2028-10-01');
  assert.equal(pt.zaehler.tore, 4);
  assert.equal(pt.ich.plaetze[1].st, 'geschafft', 'a contract that ended in between');
  assert.equal(x.s.wallet.balance - geld, 1000 + 500, 'October and the bonus');
  assert.deepEqual(pt.serien, []);
  x.weiter();
  assert.equal(x.s.wallet.balance - geld, 1500);
});

test('a fault in our part does not keep the season from starting', () => {
  const x = start();
  x.tu({ art: 'start' });
  x.s.rlhu.partner = { ich: null };
  x.engine.startNextSeason(x.s);
  assert.equal(x.s.season, 3);
  assert.match(x.logs.join(), /new season/);
  const y = start();
  y.tu({ art: 'start' });
  alt020(y);
  y.engine.startNextSeason(y.s);
  assert.deepEqual([y.s.season, y.s.rlhu.v, y.logs], [3, R.STAND, []], 'an old save on the last day of the season');
});

// What 0.3.x has written: partners and bootcamps, but no channel and no staff.
const alt031 = (x) => { const rl = x.s.rlhu; rl.v = 3; for (const k of ['kanal', 'team', 'kopie']) delete rl[k]; return rl; };

test('a save with partners keeps everything and gets an empty channel', () => {
  const x = start((s) => { s.wallet.balance = 100000; s.duels.events = []; });
  x.tu({ art: 'start' });
  x.tu({ art: 'p-ja', k: x.s.rlhu.partner.ich.angebote[0].k, stufe: 1 });
  x.tu({ art: 'camp', montag: '2028-03-06', ort: 1 });
  sicher(x, { art: 'scrim', club: 13, tag: '2028-03-01', bo: 5, fokus: 'team' });
  const rl = alt031(x), geld = x.s.wallet.balance, ohne = ({ v: _v, kopie: _k, kanal: _ka, team: _t, sponsor: _s, ...rest }) => structuredClone(rest), vorher = ohne(rl);
  assert.deepEqual(x.tu({ art: 'start' }), { ok: true });
  assert.deepEqual(ohne(rl), vorher);
  assert.equal(x.s.wallet.balance, geld);
  assert.deepEqual([rl.v, rl.kopie], [R.STAND, R.STAND]);
  assert.deepEqual(rl.kanal, { abos: 0, videos: [], stapel: [], naechste: 1, benutzt: ['e202', 'e203'], showBis: null, erster: true, summe: { videos: 0, auf: 0 }, einnahmen: { monat: '2028-02', geld: 0 }, letztes: null });
  assert.deepEqual(rl.team, { heute: '2028-02-23', monat: '2028-02', leute: { cutter: null, thumb: null, social: null, analyst: null }, ton: 'respekt', ziel: { event: null, clubs: [] }, pause: false, post: null });
});

test('a day after the update without any staff is the same as before', () => {
  const a = start();
  a.tu({ art: 'start' });
  const b = { s: structuredClone(a.s) };
  alt031(b);
  for (const { s } of [a, b]) for (let i = 0; i < 20; i++) a.engine.advance(s, a.rand, 'day');
  const ohne = (s) => { const { rlhu: { kanal: _k, team: _t, ...rlhu }, ...rest } = structuredClone(s); return { ...rest, rlhu }; };
  assert.deepEqual(ohne(b.s), ohne(a.s));
  assert.equal(a.s.social.mine, undefined, 'nobody posts anything');
});

test('a save from version 1 goes through all steps', () => {
  const x = start();
  x.tu({ art: 'start' });
  const rl = alt020(x);
  rl.v = 1;
  delete rl.zoff; delete rl.postBis;
  x.weiter();
  assert.deepEqual([rl.v, !!rl.partner, rl.camps, rl.team.leute.cutter, rl.kanal.videos], [R.STAND, true, 0, null, []]);
});

test('the update to the channel makes one copy of the career', () => {
  const x = start();
  x.tu({ art: 'start' });
  alt031(x);
  x.weiter(); x.weiter(); x.tu({ art: 'start' });
  assert.equal(x.gesichert.length, 2);
  assert.deepEqual([x.gesichert[1].rlhu.kanal, !!x.gesichert[1].rlhu.partner], [undefined, true]);
});

test('a fault in the channel does not keep the season from starting, and partners are still paid', () => {
  const x = start();
  x.tu({ art: 'start' });
  ohnePartner(x);
  const pt = x.s.rlhu.partner, geld = x.s.wallet.balance;
  pt.ich.plaetze[0] = { k: 'flinqo', v: 'zuschauer', seit: '2028-02-23', ende: '2028-12-31', lohn: 1000, raten: 9, stufe: 1, ziel: { g: 'shows', n: 5 }, sicher: 0, start: 0, r: 0, st: 'laeuft' };
  x.s.rlhu.kanal = null;
  x.s.rlhu.team = { heute: 'kaputt' };
  x.s.fixtures = [];
  for (let i = 0; i < 10; i++) x.weiter();
  assert.equal(x.s.currentDate, '2028-03-04');
  assert.equal(x.s.wallet.balance - geld, 1000);
  x.engine.startNextSeason(x.s);
  assert.deepEqual([x.s.season, x.s.currentDate], [3, '2028-10-01']);
  assert.ok(x.s.wallet.balance - geld > 1000);
  assert.ok(x.logs.length > 0);
});

test('a manager career and a career without our data stay untouched', () => {
  const x = start((s) => { s.mode = 'manager'; });
  assert.equal(x.tu({ art: 'start' }).ok, false);
  const vorher = JSON.stringify({ ...x.s, currentDate: null });
  x.weiter(); x.weiter();
  assert.equal(JSON.stringify({ ...x.s, currentDate: null }), vorher);
});

// ---- Bootcamp ----
function camp(aenderung) {
  const x = start((s) => { s.wallet.balance = 100000; s.duels.events = []; if (aenderung) aenderung(s); });
  x.tu({ art: 'start' });
  ohnePartner(x);
  const bis = (tag) => { for (let i = 0; i < 60 && x.s.currentDate < tag; i++) x.weiter(); assert.equal(x.s.currentDate, tag); };
  return { ...x, bis, rl: x.s.rlhu, geld: () => x.s.wallet.balance };
}
const BUCHEN = { art: 'camp', montag: '2028-03-06', ort: 1 };

test('a bootcamp: paid at booking, the week is taken, the result comes once on the Monday after', () => {
  const x = camp();
  assert.deepEqual(x.tu(BUCHEN), { ok: true });
  assert.equal(x.geld(), 70000);
  assert.equal(x.tu({ art: 'scrim', club: 13, tag: '2028-03-08', bo: 5, fokus: 'team' }).ok, false);
  assert.equal(x.tu({ ...BUCHEN, montag: '2028-03-13' }).ok, false, 'only one at a time');
  const xp = spieler(x.s, ICH).strengthProgress;
  x.rl.abst = 30;
  x.rl.wissen = { 13: { wir: 90, sie: 5, zuletzt: '2028-03-01' } };
  x.bis('2028-03-06');
  assert.equal(x.rl.abst, 25, 'the week before without a scrim');
  x.bis('2028-03-12');
  assert.ok(x.rl.camp);
  x.bis('2028-03-13');
  assert.deepEqual([x.rl.camp, x.rl.camps, x.rl.campEnde, x.rl.abst, x.rl.campBonus.rest], [null, 1, '2028-03-12', 65, 1], 'the week itself costs no chemistry');
  assert.deepEqual([x.rl.wissen[13].wir, x.rl.wissen[13].sie, x.rl.wissen[15].wir], [100, 5, 20]);
  assert.equal((spieler(x.s, ICH).strengthProgress - xp).toFixed(3), '0.500');
  assert.equal(x.s.inbox.filter((m) => /Bootcamp/.test(m.title)).length, 1);
  x.bis('2028-03-14');
  assert.equal(x.rl.abst, 65);
  assert.equal(x.geld(), 70000);
});

test('cancelling a bootcamp returns half, until the day before', () => {
  const x = camp();
  x.tu(BUCHEN);
  x.bis('2028-03-05');
  assert.deepEqual(x.tu({ art: 'camp-weg' }), { ok: true });
  assert.deepEqual([x.geld(), x.rl.camp, x.rl.campEnde], [85000, null, null]);
  assert.equal(x.tu({ art: 'camp-weg' }).ok, false);
  const y = camp();
  y.tu(BUCHEN);
  y.bis('2028-03-06');
  assert.equal(y.tu({ art: 'camp-weg' }).ok, false);
});

test('a bootcamp that cannot take place is paid back', () => {
  const faelle = {
    'injured on Monday': [(x) => { spieler(x.s, ICH).absence = { cat: 'injury', until: '2028-03-07' }; }, 100000],
    'brand deal of the hub': [(x) => { spieler(x.s, ICH).absence = { media: true, until: '2028-03-07' }; }, 85000],
    'the week gets locked': [(x) => { x.s.events.push({ id: 300, kind: 'open', name: 'Extra', startDate: '2028-03-08', endDate: '2028-03-08', stage: 'pending' }); }, 100000],
    'new club': [(x) => { x.s.userTeamId = 14; spieler(x.s, ICH).teamId = 14; x.s.teams.find((c) => c.id === 14).playerIds.push(ICH); }, 100000],
  };
  for (const [name, [tue, geld]] of Object.entries(faelle)) {
    const x = camp();
    x.tu(BUCHEN);
    x.bis('2028-03-03');
    tue(x);
    x.bis('2028-03-06');
    assert.deepEqual([x.rl.camp, x.geld(), x.rl.camps], [null, geld, 0], name);
    assert.ok(x.s.inbox.some((m) => m.title === 'Bootcamp fällt aus'), name);
  }
});

test('a campaign of the hub on weekends does not touch the Monday', () => {
  const x = camp();
  x.tu(BUCHEN);
  x.bis('2028-03-03');
  spieler(x.s, ICH).absence = { media: true, weekendsOnly: true, since: '2028-03-03', until: '2028-03-16' };
  x.bis('2028-03-13');
  assert.deepEqual([x.rl.camp, x.rl.camps, x.geld()], [null, 1, 70000]);
});

test('a bootcamp needs trust, money and a free week', () => {
  const nein = (x, a = BUCHEN) => { const vorher = JSON.stringify(x.s), r = x.tu(a); assert.equal(r.ok, false); assert.equal(JSON.stringify(x.s), vorher); return r.error; };
  assert.match(nein(camp((s) => { s.trust = 49; })), /vertraut/);
  assert.match(nein(camp((s) => { s.wallet.balance = 29999; })), /Geld/);
  const x = camp();
  for (const a of [{ ...BUCHEN, ort: 3 }, { ...BUCHEN, montag: '2028-03-07' }, { ...BUCHEN, montag: '2028-02-21' }, { ...BUCHEN, montag: '2028-03-20' }]) nein(x, a);
});

test('the extra strength is used up by tournaments the club plays, and ends with a change of club', () => {
  const x = camp();
  x.tu({ ...BUCHEN, ort: 2 });
  x.bis('2028-03-13');
  assert.deepEqual(x.rl.campBonus, { rest: 2, events: [] });
  const serie = (eventId, homeId = MEIN) => { x.s.fixtures.push({ id: 5000 + x.s.fixtures.length, eventId, date: x.s.currentDate, homeId, awayId: 13, bestOf: 1, played: true, homeWins: 1, awayWins: 0, games: [] }); x.weiter(); };
  serie(204, 14);
  assert.equal(x.rl.campBonus.rest, 2, 'a match of others');
  serie(204); serie(204);
  assert.deepEqual(x.rl.campBonus, { rest: 1, events: [204] });
  const fx = { eventId: 204, homeId: MEIN, awayId: 13 };
  assert.equal(R.bonus(x.s, { ...x.rl, abst: 90 }, fx, ICH), 4);
  serie(205);
  assert.deepEqual(x.rl.campBonus, { rest: 0, events: [204, 205] });
  x.s.userTeamId = 14;
  spieler(x.s, ICH).teamId = 14;
  x.weiter();
  assert.deepEqual(x.rl.campBonus, { rest: 0, events: [] });
});

test('benefits of partners in the daily work', () => {
  const mit = (v, f) => { const x = camp(); x.rl.partner.ich.plaetze[1] = { k: 'nappalo', v, seit: '2028-02-01', ende: '2028-12-31', lohn: 0, raten: 0, stufe: 0, ziel: { g: 'shows', n: 99 }, sicher: 0, start: 0, r: 0, st: 'laeuft' }; return f(x); };
  const woche = (v) => mit(v, (x) => { Object.assign(x.rl, { abst: 50, wissen: { 13: { wir: 60, sie: 30, zuletzt: '2028-01-10' } } }); const xp = spieler(x.s, ICH).strengthProgress; x.bis('2028-03-06'); return [x.rl.abst, x.rl.wissen[13].wir, Number((spieler(x.s, ICH).strengthProgress - xp).toFixed(3))]; });
  assert.deepEqual([woche('x'), woche('halten'), woche('merken'), woche('woche')], [[45, 40, 0], [50, 40, 0], [45, 60, 0], [45, 40, 0.2]]);
  const hype = (v, ...was) => mit(v, (x) => { const e = sicher(x, { art: 'show', ids: [31], partner: null, tag: '2028-03-11', bo: 5 }); x.weiter(); const r = was.map((w) => x.tu({ art: 'hype', id: e.id, was: w }).ok); return [...r, R.hype(e)]; });
  assert.deepEqual(hype('x', 'clip', 'ank'), [true, false, 30]);
  assert.deepEqual(hype('aktion', 'clip', 'ank', 'wort'), [true, true, false, 50]);
  assert.deepEqual(hype('clip', 'clip'), [true, 40]);
  assert.deepEqual(hype('hype', 'ank'), [true, 50]);
});

test('if a showmatch is cancelled on its own morning, the day does not point to a match that is gone', () => {
  let tag = null;
  // The hub itself sends the opponent away while it moves on to the day.
  const x = start((s, u) => { const { advance } = u.engine; s.fixtures = []; u.engine.advance = (...a) => { if (tag === R.plusTage(s.currentDate, 1)) spieler(s, 31).absence = { since: tag, until: tag }; return advance(...a); }; });
  x.tu({ art: 'start' });
  ohnePartner(x);
  tag = R.plusTage(x.s.currentDate, 3);
  const e = sicher(x, { art: 'show', ids: [31], partner: null, tag, bo: 5 });
  while (R.plusTage(x.s.currentDate, 1) < tag) x.weiter();
  assert.equal(e.st, 'accepted');
  assert.deepEqual(x.weiter(), { stopped: 'rlhu' });
  assert.equal(e.st, 'cancelled');
});

test('a fault in one part does not keep the others from noticing a new club', () => {
  const x = start();
  x.tu({ art: 'start' });
  x.tu({ art: 'mans' });
  assert.deepEqual(x.tu({ art: 'k-nimm', rolle: 'analyst', stufe: 0 }), { ok: true });
  x.s.rlhu.mans = { tab: null };
  x.s.rlhu.team.ziel = { event: R.gruppe(x.s).event.id, clubs: [99] };
  x.s.userTeamId = 13;
  spieler(x.s, x.s.userPlayerId).teamId = 13;
  x.weiter();
  assert.equal(x.s.rlhu.clubId, 13);
  assert.ok(!x.s.rlhu.team.ziel.clubs.includes(99), 'the analyst starts again');
  assert.ok(x.logs.length > 0);
});

// ---- Showmatch: names, best of 3, calling off ----
const verabredet = (aktion = {}, aenderung) => {
  const x = start(aenderung);
  x.tu({ art: 'start' });
  ohnePartner(x);
  x.s.fixtures = [];
  const e = sicher(x, { art: 'show', ids: [31], partner: null, tag: '2028-02-26', bo: 3, ...aktion });
  while (e.st === 'waiting') x.weiter();
  assert.equal(e.st, 'accepted');
  return { ...x, e, fx: () => x.s.fixtures.find((f) => f.rlhu === e.id) };
};

test('a showmatch can be a best of 3', () => {
  const x = verabredet();
  assert.equal(x.fx().bestOf, 3);
  assert.equal(x.tu({ art: 'show', ids: [33], partner: null, tag: '2028-03-01', bo: 1 }).ok, false);
});

test('a showmatch can be called off with a reason, also on the day itself until the first game', () => {
  const folgen = {};
  for (const warum of ['krank', 'turnier', 'technik', 'lust']) {
    const x = verabredet(), vorher = spieler(x.s, ICH).followers, rivale = x.s.rlhu.extra[31] || 0, chance = R.showChance(x.s, x.s.rlhu, [31], null);
    while (x.s.currentDate < x.e.tag) x.weiter();
    assert.ok(x.fx());
    assert.equal(x.tu({ art: 'weg', id: x.e.id }).ok, false);
    assert.equal(x.tu({ art: 'weg', id: x.e.id, warum: 'faul' }).ok, false);
    assert.deepEqual(x.tu({ art: 'weg', id: x.e.id, warum }), { ok: true });
    assert.equal(x.e.st, 'cancelled');
    assert.equal(x.fx(), undefined);
    assert.equal(x.tu({ art: 'weg', id: x.e.id, warum }).ok, false, 'only once');
    assert.equal(x.s.inbox.filter((m) => /31|A2/.test(m.title)).length >= 1, true);
    folgen[warum] = [vorher - spieler(x.s, ICH).followers, (x.s.rlhu.extra[31] || 0) - rivale > 0, R.showChance(x.s, x.s.rlhu, [31], null) - chance];
    assert.deepEqual(x.weiter(), { stopped: 'day' }, 'the day goes on');
    assert.deepEqual(x.logs, []);
  }
  assert.ok(folgen.krank[0] > 0 && folgen.krank[0] < folgen.technik[0] && folgen.technik[0] < folgen.lust[0]);
  assert.deepEqual([folgen.turnier[0], folgen.turnier[2]], [0, -10]);
  assert.deepEqual(Object.values(folgen).map((f) => f[1]), [false, false, false, true], 'only no reason at all heats up the rivalry');
});

test('a showmatch that has begun cannot be called off, a scrim not on its day', () => {
  const x = verabredet();
  while (x.s.currentDate < x.e.tag) x.weiter();
  x.s.pendingMatch = x.fx().id;
  assert.equal(x.tu({ art: 'weg', id: x.e.id, warum: 'technik' }).ok, false);
  x.s.pendingMatch = null;
  x.engine.applyUserResult(x.s, x.fx(), { wir: true }, x.rand);
  assert.equal(x.fx().games.length, 1);
  assert.equal(x.tu({ art: 'weg', id: x.e.id, warum: 'technik' }).ok, false);
});

test('the score bug names the players in a showmatch and keeps the logos of the clubs', () => {
  const x = verabredet({ ids: [30, 31], partner: 6, tag: '2028-02-27' }), team = (id) => ({ abbrev: 'CLB', name: `Club ${id}`, logoPath: `${id}.png`, wins: 0 });
  x.scorebug.seiten = (fx) => ({ left: team(MEIN), right: team(fx.awayId) });
  const spec = (fx) => x.scorebug.specFor({ state: x.s, fx });
  const a = spec(x.fx());
  assert.deepEqual([a.left.name, a.left.logoPath, a.right.name, a.right.abbrev, a.right.logoPath], ['Ich & Sechs', `${MEIN}.png`, 'A1 & A2', 'A1 & A2', '10.png']);
  assert.equal(spec({ bestOf: 5, homeId: MEIN, awayId: 10, eventId: 204 }).right.name, 'Club 10');
});

test('the game gets the names of the players, and everything else stays as the hub sends it', () => {
  const x = verabredet(), fx = x.fx(), send = (...befehle) => { x.rcon.send(befehle, { timeoutMs: 5 }); return x.rcon.gesendet.at(-1); };
  assert.deepEqual(send('rcon_refresh_allowed', 'rlcareer_replay_name "Chamäleons vs Adler - Showmatch - Game 1"', `rlcareer_arm ${fx.id} size=1`, 'rlcareer_watch_match "Chamäleons;Adler" play'),
    [['rcon_refresh_allowed', 'rlcareer_replay_name "Ich vs A2 - Showmatch - Game 1"', `rlcareer_arm ${fx.id} size=1`, 'rlcareer_watch_match "Ich;A2" play'], { timeoutMs: 5 }]);
  assert.equal(send('rlcareer_set_teams "Chamäleons;Adler;200;310"', `rlcareer_arm ${fx.id}`)[0][0], 'rlcareer_set_teams "Ich;A2;200;310"');
  spieler(x.s, 31).name = 'A";quit $1';
  assert.equal(send('rlcareer_watch_match "Chamäleons;Adler" play', `rlcareer_arm ${fx.id}`)[0][0], 'rlcareer_watch_match "Ich;A  quit $1" play');
  const fremd = ['rlcareer_watch_match "Chamäleons;Adler" play', 'rlcareer_arm 99'];
  assert.deepEqual(send(...fremd)[0], fremd);
  assert.deepEqual(send('rlcareer_locker')[0], ['rlcareer_locker']);
  x.rcon.send(null);
  assert.equal(x.rcon.gesendet.at(-1)[0], null);
  assert.deepEqual(x.logs, []);
});

test('the score board gets its own picture, and without pictures the logos stay', () => {
  const x = verabredet({}, (s, u) => { u.bilder = { karten: (_s, _fx, id) => { if (u.bilder.kaputt) throw new Error('no photo'); return { gross: `g${id}`, tafel: `t${id}` }; } }; u.scorebug.render = (o) => o.spec; });
  x.scorebug.seiten = () => ({ left: { logoPath: 'L', crop: {}, dark: true }, right: { logoPath: 'R', crop: {}, dark: true } });
  const spec = x.scorebug.specFor({ state: x.s, fx: x.fx() });
  assert.deepEqual([spec.left.logoPath, spec.right.logoPath, spec.right.crop, spec.right.dark], [`g${MEIN}`, 'g10', null, false]);
  assert.deepEqual([x.scorebug.render({ spec }).left.logoPath, x.scorebug.render({ spec }).right.logoPath], [`t${MEIN}`, 't10']);
  x.u.bilder.kaputt = true;
  const ohne = x.scorebug.specFor({ state: x.s, fx: x.fx() });
  assert.deepEqual([ohne.right.logoPath, ohne.right.name], ['R', 'A2']);
  assert.equal(x.scorebug.render({ spec: ohne }).right.logoPath, 'R');
  assert.equal(x.logs.length, 2);
});

const x2gesammelt = [];
test('replays: the plugin is armed in the same batch, the career is collected once, and watch in game goes to the replays part', () => {
  const r = { gesammelt: [], befehle: (state, b) => [...b, `arm ${state.currentDate}`], einsammeln: (state) => r.gesammelt.push(state), saisonwechsel: () => {}, monat: () => null, abspielen: (state, d) => ({ ok: true, d }) };
  const x = verabredet({}, (_s, u) => { u.replays = r; });
  const x2 = start((_s, u) => { u.replays = { ...r, gesammelt: [], einsammeln: (state) => x2gesammelt.push(state) }; });
  x2.tu({ art: 'start' });
  x2.tu({ art: 'hype', id: 0, was: 'ank' });
  assert.equal(x2gesammelt.length, 1, 'once for this career when the hub first works with it, without a new day');
  assert.ok(r.gesammelt.length >= 1);
  x.rcon.send([`rlcareer_arm ${x.fx().id}`], {});
  assert.deepEqual(x.rcon.gesendet.at(-1)[0], [`rlcareer_arm ${x.fx().id}`, `arm ${x.s.currentDate}`]);
  assert.deepEqual(x.tu({ art: 'replay', fx: 7, spiel: 1, t: 12, mehr: 1 }), { ok: true, d: { fx: 7, spiel: 1, t: 12 } });
  r.befehle = () => { throw new Error('kaputt'); };
  x.rcon.send(['rlcareer_locker'], {});
  assert.deepEqual(x.rcon.gesendet.at(-1)[0], ['rlcareer_locker'], 'a broken part does not stop the game');
  assert.match(x.logs.join(), /replays: kaputt/);
});

test('without the replays part watch in game says no', () => {
  const x = start();
  x.tu({ art: 'start' });
  assert.equal(x.tu({ art: 'replay', fx: 1, spiel: 1, t: 0 }).ok, false);
});

test('replays: favourites, rules and clean-up go to the replays part, and recordings are collected before played matches leave the list', () => {
  const r = { gerufen: [], befehle: (s, b) => b, einsammeln: () => r.gerufen.push('einsammeln'), saisonwechsel: () => r.gerufen.push('saison'), monat: () => null,
    stern: (s, d) => { r.gerufen.push(['stern', d]); return { ok: true }; }, regeln: (s, d) => (d.nach === 9 ? { ok: false, error: 'This is not possible anymore.' } : { ok: true }), aufraeumen: () => ({ ok: true, n: 2 }), abspielen: () => ({ ok: true }) };
  const x = verabredet({}, (_s, u) => { u.replays = r; });
  r.gerufen.length = 0;
  assert.deepEqual(x.tu({ art: 'replay-stern', fx: 7 }), { ok: true });
  assert.deepEqual(r.gerufen.filter((g) => Array.isArray(g)), [['stern', { fx: 7 }]]);
  assert.ok(r.gerufen.includes('saison'), 'the season check runs with every action');
  assert.deepEqual(x.tu({ art: 'replay-regeln', regeln: { nach: 1 } }), { ok: true });
  assert.equal(x.tu({ art: 'replay-regeln', regeln: { nach: 9 } }).ok, false);
  assert.equal(x.tu({ art: 'replay-regeln' }).ok, false);
  assert.deepEqual(x.tu({ art: 'replay-aufraeumen' }), { ok: true }, 'only ok, the window gets the new state from the hub');
  r.gerufen.length = 0;
  x.weiter();
  assert.ok(r.gerufen.includes('einsammeln'));
});

test('replays: my goal of the month comes as a message, someone else\'s does not', () => {
  let sieger = null;
  const r = { befehle: (st, b) => b, einsammeln() {}, saisonwechsel() {}, monat: () => { const x = sieger; sieger = null; return x; } };
  const x = verabredet({}, (_s, u) => { u.replays = r; });
  const vorher = x.s.inbox.length;
  sieger = { ich: false, monat: '2028-02', gegen: 10, anzahl: 4 };
  x.weiter();
  assert.equal(x.s.inbox.length, vorher);
  sieger = { ich: true, monat: '2028-02', gegen: 10, anzahl: 4 };
  x.weiter();
  const m = x.s.inbox.at(-1);
  assert.match(m.title, /Tor des Monats|goal of the month/i);
  assert.match(m.body, /Februar/);
  assert.match(m.body, /3/);
});

test('dev app: a test match tomorrow, 1v1 best of 1 against a pro, that changes nothing in the career', () => {
  const ohne = start();
  ohne.tu({ art: 'start' });
  assert.equal(ohne.tu({ art: 'testspiel' }).ok, false, 'only in the dev app');
  const x = start((_s, u) => { u.dev = true; });
  x.tu({ art: 'start' });
  const rl = x.s.rlhu, vorher = { f: spieler(x.s, ICH).followers, geld: x.s.wallet && x.s.wallet.balance, shows: rl.shows.length, rang: JSON.stringify(rl.rang), news: x.s.news.length };
  assert.deepEqual(x.tu({ art: 'testspiel' }), { ok: true });
  assert.equal(x.tu({ art: 'testspiel' }).ok, false, 'one at a time');
  const e = rl.plan.find((p) => p.test), fx = x.s.fixtures.find((f) => f.rlhu === e.id);
  const morgen = R.plusTage(x.s.currentDate, 1);
  assert.deepEqual([e.st, e.bo, e.tag, e.gegner.length, fx.bestOf, fx.teamSize, fx.date, fx.stage], ['accepted', 1, morgen, 1, 1, 1, morgen, 'showmatch']);
  assert.notEqual(spieler(x.s, e.gegner[0]).teamId, MEIN);
  assert.deepEqual([fx.seite, require('../addon/seiten.js').orange(x.s, fx)], ['orange', true], 'always on orange, to test the team color');
  x.engine.applyUserResult(x.s, fx, { wir: true }, x.rand);
  assert.ok(fx.played, 'one game decides it');
  assert.deepEqual([e.st, e.ergebnis.gewonnen], ['played', true]);
  assert.deepEqual({ f: spieler(x.s, ICH).followers, geld: x.s.wallet && x.s.wallet.balance, shows: rl.shows.length, rang: JSON.stringify(rl.rang), news: x.s.news.length }, vorher);
  assert.match(x.s.inbox.at(-1).title, /Testspiel gegen .+: 1-0/);
  assert.deepEqual(x.logs, []);
});
