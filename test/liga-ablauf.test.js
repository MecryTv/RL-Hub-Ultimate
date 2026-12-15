'use strict';
// The league day by day, through the real ultimate.js and a small stand-in for the hub. Today is 2028-02-23, a Wednesday: six of seven matchdays of the spring league are over.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const L = require('../addon/liga.js')(R);
const { start, ohnePartner, sicher, spieler } = require('./umgebung.js');
const { ICH, MEIN, spieler: person } = require('./laufend.js');

// The test career has six clubs. This adds more until there are two divisions of 32.
function welt(s, n = 58) {
  for (let i = 0; i < n; i++) {
    const id = 100 + i, ids = [1, 2, 3].map((k) => 1000 + i * 10 + k);
    s.teams.push({ id, name: `Club ${id}`, abbrev: 'C', region: ['eu', 'na', 'sam'][i % 3], logo: null, colors: [], playerIds: ids });
    for (const p of ids) s.players.push(person(p, `P${p}`, id, 92 - Math.floor(i / 2)));
  }
}
const naechsteSaison = (s) => {
  Object.assign(s, { season: s.season + 1, currentDate: '2028-10-01', fixtures: [], duels: { season: 3, events: [] }, intl: { cups: [] } });
  s.events = [['open', 'Open 1', '2028-11-11'], ['worlds', 'World Championship', '2029-09-12']].map(([kind, name, startDate], i) => ({ id: 400 + i, kind, name, startDate, endDate: R.plusTage(startDate, 2), stage: 'pending', groups: [] }));
  return '';
};
function bereit({ aenderung } = {}) {
  const x = start((s, u) => { welt(s); u.engine.startNextSeason = naechsteSaison; if (aenderung) aenderung(s, u); });
  assert.deepEqual(x.tu({ art: 'start' }), { ok: true });
  ohnePartner(x);
  const l = () => x.s.rlhu.liga, partie = () => x.s.fixtures.find((f) => f.rlhu && f.rlhu === (l().offen || {}).id);
  // Goes on day by day. "spielen" decides what happens with my matches.
  const bis = (tag, spielen = (fx) => x.engine.simulateFixture(x.s, fx, x.rand)) => {
    for (let i = 0; i < 800 && x.s.currentDate < tag; i++) {
      const r = x.weiter();
      if (r.stopped !== 'matchday') continue;
      const fx = x.s.fixtures.find((f) => f.id === r.fixtureId);
      if (fx.rlhu) spielen(fx); else x.s.fixtures = x.s.fixtures.filter((f) => f !== fx);
    }
    assert.ok(x.s.currentDate >= tag, x.s.currentDate);
  };
  const div = () => l().div[L.divisionVon(l(), x.s.userTeamId)], zeile = (id = MEIN) => div().tab[id];
  // As if the player only got the add-on today: the league does not exist yet, the next action or day brings it.
  const vonVorn = () => { x.s.fixtures = x.s.fixtures.filter((f) => f.stage !== 'league'); delete x.s.rlhu.liga; };
  return { ...x, l, partie, bis, div, zeile, vonVorn, post: () => x.s.inbox.map((m) => m.title) };
}
const einmal = (l) => { const alle = l.div.flatMap((d) => d.c); assert.equal(new Set(alle).size, alle.length); return alle.length; };
const summen = (d) => d.g.map((g) => [new Set(g.map((id) => d.tab[id][0])).size, g.reduce((n, id) => n + d.tab[id][4], 0), g.reduce((n, id) => n + d.tab[id][1] - d.tab[id][2], 0)]);

// ---- The first visit ----
test('the league is there by itself, with everything that has been played so far, and nobody can start it', () => {
  const x = bereit();
  const l = x.l();
  assert.equal(x.tu({ art: 'liga' }).ok, false);
  assert.equal(x.s.inbox.filter((m) => /Dein Club ist dabei/.test(m.title)).length, 1);
  assert.match(x.s.inbox.at(-1).body, /Division \d\./);
  assert.equal(einmal(l), 64);
  assert.deepEqual(l.div.map((d) => d.c.length), [32, 32]);
  assert.deepEqual([l.teil, l.termine.los1, l.termine.ko.at(-1)], ['spring', '2028-01-02', '2028-03-18']);
  assert.equal(l.tag, l.termine.tage.filter((d) => d < '2028-02-24').length);
  assert.ok(l.tag > 0 && l.neu);
  for (const d of l.div) assert.deepEqual(summen(d), Array(4).fill([1, 0, 0]));
  assert.equal(x.zeile()[0], l.tag);
  assert.equal(l.letzte.length, l.tag);
  assert.equal(l.letzte[0].length, 4);
  assert.ok(JSON.stringify(l).length < 16000, String(JSON.stringify(l).length));
  const vorher = JSON.stringify(l);
  x.tu({ art: 'start' });
  assert.equal(JSON.stringify(x.l()), vorher);
  x.vonVorn();
  x.weiter();
  assert.equal(x.l().teil, 'spring', 'also without any click, on the next day');
  assert.deepEqual(x.tu({ art: 'liga-gesehen', was: 'neu' }), { ok: true });
  assert.equal(x.l().neu, 0);
  assert.equal(x.tu({ art: 'liga-gesehen', was: 'alles' }).ok, false);
});

test('the same career always has the same draw, at any time', () => {
  const a = bereit(), b = bereit();
  b.vonVorn();
  b.weiter(); b.weiter();
  assert.deepEqual(b.l().div.map((d) => d.g), a.l().div.map((d) => d.g));
});

test('no league without the Worlds or with too few clubs, the page can say so', () => {
  const x = bereit({ aenderung: (s) => { s.events = s.events.filter((e) => e.kind !== 'worlds'); } });
  assert.equal(x.l().termine, null);
  assert.equal(x.weiter().stopped, 'day');
  const y = start();
  y.tu({ art: 'start' });
  assert.equal(y.s.rlhu.liga.termine, null);
  assert.deepEqual([...x.logs, ...y.logs], []);
});

test('a matchday moves out of the way of a date that is already planned', () => {
  const x = bereit(), tag = x.l().termine.tage.find((d) => d > '2028-02-24');
  x.vonVorn();
  x.s.rlhu.plan.push({ id: 1, art: 'scrim', st: 'accepted', gegner: 13, tag, bo: 5, fokus: 'team', meinClub: MEIN });
  x.tu({ art: 's-blick' });
  assert.ok(!x.l().termine.tage.includes(tag), tag);
  assert.equal(new Set(x.l().termine.tage).size, 7);
  assert.deepEqual(x.l().termine.tage, x.l().termine.tage.slice().sort());
});

// ---- My match ----
test('on a matchday there is a match, and nothing else fits on that day', () => {
  const x = bereit(), tag = x.l().termine.tage[x.l().tag];
  assert.equal(R.planbar(x.s, x.s.rlhu, tag, 1), 'league');
  assert.equal(R.abende(x.s.rlhu, tag), 0, 'it takes no evening');
  x.bis(tag);
  const fx = x.partie(), gegner = L.gegnerAm(x.div(), MEIN, x.l().tag);
  assert.deepEqual([fx.date, fx.stage, fx.bestOf, fx.homeId, fx.awayId, fx.teamSize, fx.kickoff], [tag, 'league', 5, MEIN, gegner, 3, true]);
  assert.deepEqual(fx.lineups[MEIN], [ICH, 6, 5]);
  assert.equal(fx.lineups[gegner].length, 3);
  assert.deepEqual(x.weiter(), { stopped: 'matchday', fixtureId: fx.id });
  x.tu({ art: 'mans' });
  assert.equal(x.tu({ art: 'mans-start', n: 1, runde: 1, meine: [] }).ok, false);
  const vorher = [...x.zeile()], n = x.l().tag;
  x.engine.simulateFixture(x.s, fx, x.rand);
  assert.equal(x.l().tag, n + 1);
  assert.deepEqual([x.zeile()[0], x.zeile()[1], x.zeile()[3]], [vorher[0] + 1, vorher[1] + 1, vorher[3] + 3]);
  for (const d of x.l().div) assert.deepEqual(summen(d), Array(4).fill([1, 0, 0]), 'all the others have played too');
  assert.equal(x.tu({ art: 'mans-start', n: 1, runde: 1, meine: [] }).ok, false, 'not on the same evening');
  assert.equal(x.scorebug.specFor({ state: x.s, fx }).header[0], 'KICK OFF', 'it is over');
});

test('what a match brings, once, and what it leaves alone', () => {
  const x = bereit(), felder = ['form', 'followers', 'morale', 'rating', 'season', 'potential', 'intl'];
  x.bis(x.l().termine.tage[x.l().tag]);
  const fx = x.partie(), alle = Object.values(fx.lineups).flat(), bild = () => JSON.stringify(alle.map((id) => felder.map((k) => spieler(x.s, id)[k]))), vorher = bild(), xp = spieler(x.s, ICH).strengthProgress, { abst, zaehler } = { abst: x.s.rlhu.abst, zaehler: { ...x.s.rlhu.partner.zaehler } };
  assert.equal(x.scorebug.specFor({ state: x.s, fx }).header[0], 'ULTIMATE LEAGUE');
  for (const wir of [true, false, true, true]) x.engine.applyUserResult(x.s, fx, { wir }, x.rand);
  assert.equal(bild(), vorher);
  assert.ok(Math.abs(spieler(x.s, ICH).strengthProgress - xp - 0.1) < 1e-9, '100 XP');
  assert.equal(x.s.rlhu.abst, abst + 4);
  assert.deepEqual(x.s.rlhu.partner.zaehler, { ...zaehler, liga: 1 }, 'only the win, for the tasks of the partners');
  assert.deepEqual([x.s.news.length, x.s.social.posts.length], [0, 0]);
  assert.deepEqual([x.l().ergebnis.wir, x.l().ergebnis.sie, x.l().ergebnis.punkte, x.l().ergebnis.ich], [3, 1, 3, [4, 4, 0, 0]]);
  const stand = JSON.stringify(x.l());
  x.engine.simulateFixture(x.s, fx, x.rand);
  assert.equal(JSON.stringify(x.l()), stand);
  x.weiter();
  assert.equal(x.l().ergebnis, null);
});

test('chemistry and knowledge count in the league, the bootcamp does not', () => {
  const x = bereit();
  x.bis(x.l().termine.tage[x.l().tag]);
  const fx = x.partie(), rl = x.s.rlhu;
  Object.assign(rl, { abst: 90, campBonus: { rest: 2, events: [] }, wissen: { [fx.awayId]: { wir: 90, sie: 90 } } });
  assert.equal(R.bonus(x.s, rl, fx, ICH), 3);
  rl.abst = 50;
  assert.equal(R.bonus(x.s, rl, fx, ICH), 2);
  assert.equal(R.bonus(x.s, rl, fx, fx.lineups[fx.awayId][0]), 1);
  assert.equal(x.talk.boostFor(fx, ICH), 4);
  assert.equal(R.bonus(x.s, rl, { ...fx, stage: 'scrim' }, ICH), 0);
});

test('giving up is a clear defeat without XP', () => {
  const x = bereit();
  x.bis(x.l().termine.tage[x.l().tag]);
  const xp = spieler(x.s, ICH).strengthProgress, punkte = x.zeile()[3], verloren = x.zeile()[2];
  x.engine.forfeitUserSeries(x.s, x.partie(), x.rand);
  assert.deepEqual([x.zeile()[3], x.zeile()[2], x.l().ergebnis.sie, spieler(x.s, ICH).strengthProgress], [punkte, verloren + 1, 3, xp]);
});

test('without me the match is calculated, and the day goes on', () => {
  const x = bereit(), tag = x.l().termine.tage[x.l().tag], n = x.l().tag;
  spieler(x.s, ICH).absence = { until: tag };
  x.bis(tag);
  assert.equal(x.partie(), undefined);
  assert.equal(x.l().tag, n + 1);
});

// ---- A whole season ----
test('300 days at once are the same as day by day, apart from my own matches', () => {
  const a = bereit(), b = bereit();
  for (const x of [a, b]) x.s.fixtures = x.s.fixtures.filter((f) => f.played);
  a.bis('2028-09-10', (fx) => { a.s.fixtures = a.s.fixtures.filter((f) => f !== fx); });
  b.s.currentDate = '2028-09-10';
  b.engine.nextUserSeries(b.s, b.rand);
  const ohne = ({ offen, naechste, ergebnis, belegt, ...l }) => l;
  assert.deepEqual(ohne(b.l()), ohne(a.l()));
  assert.equal(b.l().ko, 4);
});

test('a message after every league match of my club, with the score and what it means', () => {
  // Joining a running league: what was played before is not reported.
  assert.deepEqual(bereit().s.inbox.filter((m) => /schlägt|verliert/.test(m.title)), []);
  const x = bereit({ aenderung: (s) => { s.currentDate = '2028-01-01'; s.fixtures = []; } });
  x.weiter();
  const name = (id) => x.s.teams.find((t) => t.id === id).name, ergebnisse = () => x.s.inbox.filter((m) => /schlägt|verliert/.test(m.title));
  x.bis(R.plusTage(x.l().termine.tage[0], 1));
  const [a, b, sa, sb] = x.l().letzte.at(-1).find((z) => z[0] === MEIN || z[1] === MEIN), wir = a === MEIN ? sa : sb, sie = a === MEIN ? sb : sa;
  assert.equal(ergebnisse().length, 1);
  assert.equal(ergebnisse()[0].title, wir > sie ? `Ultimate League: ${name(MEIN)} schlägt ${name(a === MEIN ? b : a)} ${wir}:${sie}` : `Ultimate League: ${name(MEIN)} verliert ${wir}:${sie} gegen ${name(a === MEIN ? b : a)}`);
  assert.match(ergebnisse()[0].body, /^Spieltag 1 von 7: Ihr steht jetzt auf Platz [1-8] in Gruppe [A-D]\.$/);
  // Through the groups and the bracket: one message for each match, with the next round or the title.
  x.bis('2028-09-10');
  assert.equal(ergebnisse().length, L.SPIELTAGE + 4);
  assert.deepEqual(ergebnisse().slice(-4).map((m) => m.body), ['Ihr steht im Viertelfinale.', 'Ihr steht im Halbfinale.', 'Ihr steht im Finale.', 'Ihr gewinnt das Finale.']);
  assert.deepEqual(x.logs, []);
});

// The place counts all matches of the matchday, not only those before mine (audit: with my club at 80 it said place 1 instead of 4).
test('the place in the message is the one after the whole matchday', () => {
  const x = bereit({ aenderung: (s) => { s.currentDate = '2028-01-01'; s.fixtures = []; for (const p of s.players) if (p.teamId === MEIN) p.rating = 80; } });
  x.weiter();
  for (let k = 0; k < L.SPIELTAGE; k++) {
    x.bis(R.plusTage(x.l().termine.tage[k], 1));
    const m = x.s.inbox.filter((m) => /schlägt|verliert/.test(m.title)).at(-1);
    const d = x.l().div.find((d) => d.g.some((g) => g.includes(MEIN))), g = d.g.find((g) => g.includes(MEIN));
    assert.equal(Number(/Platz (\d)/.exec(m.body)[1]), L.ordnen(g, d.tab).indexOf(MEIN) + 1, `matchday ${k + 1}`);
  }
});

test('won through: champion, unbeaten, money, and one message for each', () => {
  const x = bereit({ aenderung: (s) => { s.currentDate = '2028-01-01'; s.fixtures = []; } });
  assert.deepEqual([x.l().tag, x.l().neu, x.l().div[0].g], [0, 0, null]);
  assert.deepEqual(x.weiter(), { stopped: 'rlhu' }, 'the first draw');
  assert.match(x.post().at(-1), /^Ultimate League: /);
  const geld = x.s.wallet.balance, div = L.divisionVon(x.l(), MEIN);
  x.bis(x.l().termine.los2);
  assert.equal(x.zeile()[2], 0);
  assert.ok(x.l().titel.some((t) => t.k === 'ungeschlagen' && t.jahr === 2028 && t.teil === 'spring' && t.div === div));
  x.bis('2028-09-10');
  assert.equal(x.l().titel.at(-1).k, 'meister');
  assert.equal(x.l().titel.filter((t) => t.k === 'meister').length, 1);
  assert.equal(x.s.wallet.balance - geld, x.l().titel.reduce((n, t) => n + L.praemie(t.k, t.div), 0));
  assert.ok(x.s.inbox.some((m) => m.body.includes(L.titelText('meister', div, 2028, 'spring'))));
  assert.deepEqual(x.l().div.map((d) => d.baum[3][0].slice(2).some((n) => n === 4)), [true, true], 'the final is a best of seven');
  assert.deepEqual(x.logs, []);
});

test('who loses everything is out after the groups, the league goes on', () => {
  const x = bereit({ aenderung: (s) => { s.currentDate = '2028-01-01'; s.fixtures = []; } });
  const verliere = (fx) => { while (!fx.played) x.engine.applyUserResult(x.s, fx, { wir: false }, x.rand); };
  x.bis('2028-09-10', verliere);
  assert.deepEqual([x.zeile()[1], x.zeile()[3]], [0, 0]);
  assert.equal(L.koPartie(x.div(), MEIN, 0), null);
  assert.equal(x.l().ko, 4);
  assert.ok(x.l().titel.every((t) => !['meister', 'finalist', 'ungeschlagen'].includes(t.k)));
});

test('a fault on a matchday does not stop partners and scrims', () => {
  const x = bereit(), tag = x.l().termine.tage[x.l().tag];
  x.l().div[0].tab = null;
  spieler(x.s, ICH).absence = { until: tag };
  x.bis(tag);
  assert.equal(x.s.rlhu.partner.heute, tag);
  assert.ok(x.logs.some((z) => z.startsWith(`Ultimate, ${tag}`)));
});

test('loading again on the day of the draw gives the same groups', () => {
  const x = bereit({ aenderung: (s) => { s.currentDate = '2028-01-01'; s.fixtures = []; } }), kopie = JSON.parse(JSON.stringify(x.s));
  x.weiter();
  const y = start((s) => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, kopie); });
  y.weiter();
  assert.deepEqual(y.s.rlhu.liga, x.l());
});

// ---- Clubs and seasons ----
test('another club takes over its own results, the open match is played without me', () => {
  const x = bereit(), tag = x.l().termine.tage[x.l().tag];
  x.bis(tag);
  const n = x.l().tag, neu = x.l().div[1 - L.divisionVon(x.l(), MEIN)].c[0];
  x.s.userTeamId = neu;
  spieler(x.s, ICH).teamId = neu;
  x.weiter();
  assert.equal(x.l().offen, null);
  assert.equal(x.l().tag, n + 1);
  assert.equal(x.s.fixtures.some((f) => f.stage === 'league'), false);
  assert.deepEqual(x.l().st, {}, 'another division, the statistics start at zero');
  assert.ok(x.l().belegt.length > 0);
  assert.equal(x.zeile(neu)[0], n + 1);
});

test('four go up, the last of every group goes down, nobody is lost over ten seasons', () => {
  const x = bereit();
  x.bis('2028-09-10');
  const [a, b] = structuredClone(x.l().div), auf = b.baum[2].flatMap((m) => m.slice(0, 2)), ab = a.g.map((g) => L.ordnen(g, a.tab).at(-1));
  const div = L.divisionVon(x.l(), MEIN);
  x.engine.startNextSeason(x.s, x.rand);
  const l = x.l();
  assert.deepEqual(x.logs, []);
  for (const id of auf) assert.ok(l.div[0].c.includes(id));
  for (const id of ab) assert.ok(l.div[1].c.includes(id));
  assert.deepEqual([l.season, l.teil, l.jahr, l.tag, l.ko, l.div[0].g, l.div.map((d) => d.c.length)], [3, 'fall', 2028, 0, 0, null, [32, 32]]);
  assert.equal(l.historie.length, 1);
  assert.deepEqual([l.historie[0].season, l.historie[0].teil, l.historie[0].div], [2, 'spring', div]);
  for (let i = 0; i < 10; i++) {
    const weg = x.s.teams.find((c) => c.id >= 100).id, id = 900 + i;
    x.s.teams = x.s.teams.filter((c) => c.id !== weg);
    x.s.teams.push({ id, name: `Neu ${i}`, region: 'na', playerIds: [1, 2, 3].map((k) => 9000 + i * 10 + k) });
    for (const p of x.s.teams.at(-1).playerIds) x.s.players.push(person(p, `N${p}`, id, 75));
    x.engine.startNextSeason(x.s, x.rand);
    assert.equal(einmal(x.l()), 64, `season ${i}`);
    assert.deepEqual(x.l().div.map((d) => d.c.length), [32, 32]);
  }
  assert.deepEqual(x.logs, []);
  assert.equal(x.l().historie.length, 11);
});

test('a fault while the league begins stops nothing else, and it is tried again the next day', () => {
  const x = bereit(), { regions } = x.s;
  x.vonVorn();
  const teams = x.s.teams;
  Object.defineProperty(x.s, 'duels', { configurable: true, get() { throw new Error('kaputt'); } });
  x.s.rlhu.liga = undefined;
  x.tu({ art: 's-blick' });
  delete x.s.duels;
  x.s.duels = { events: [] };
  assert.ok(regions && teams);
  assert.equal(x.s.rlhu.liga, undefined);
  x.weiter();
  assert.ok(x.l().termine);
});

test('a player without a club has no league until the next contract', () => {
  const x = bereit();
  x.vonVorn();
  x.s.userTeamId = -1;
  x.weiter();
  assert.equal(x.s.rlhu.liga, undefined);
  x.s.userTeamId = MEIN;
  x.weiter();
  assert.ok(x.l());
});

test('the season of the hub starts even if the league fails', () => {
  const x = bereit();
  x.l().div = null;
  assert.equal(x.engine.startNextSeason(x.s, x.rand), '');
  assert.equal(x.s.season, 3);
  assert.equal(x.s.rlhu.heute, '2028-10-01');
  assert.ok(x.logs.length > 0);
});

// ---- Twice a year ----
test('after the league in autumn comes the one in spring: new draw, up and down, own titles', () => {
  const x = bereit();
  x.bis('2028-09-10');
  x.engine.startNextSeason(x.s, x.rand);
  x.bis('2028-12-31');
  const alt = structuredClone(x.l()), auf = alt.div[1].baum[2].flatMap((m) => m.slice(0, 2));
  assert.deepEqual([alt.teil, alt.jahr, alt.tag, alt.ko, alt.fertig], ['fall', 2028, 7, 4, true]);
  x.bis('2029-01-01');
  const l = x.l();
  assert.deepEqual([l.teil, l.jahr, l.season, l.tag, l.ko, l.div[0].g, l.neu, l.heute], ['spring', 2029, 3, 0, 0, null, 0, '2029-01-01']);
  assert.equal(einmal(l), 64);
  for (const id of auf) assert.ok(l.div[0].c.includes(id));
  assert.deepEqual(l.titel, alt.titel, 'the titles stay');
  assert.deepEqual(l.historie.map((h) => [h.season, h.teil]), [[2, 'spring'], [3, 'fall']]);
  const n = x.post().length;
  x.weiter();
  assert.ok(x.post().length > n && l.div[0].g, 'the draw of the groups, with a message');
  assert.notDeepEqual(l.div[0].g, alt.div[0].g);
  x.bis('2029-09-10');
  assert.deepEqual([x.l().tag, x.l().ko], [7, 4]);
  const meister = x.l().titel.filter((t) => t.k === 'meister').map((t) => t.text.replace(/^(DIVISION \d|ULTIMATE LEAGUE) /, ''));
  assert.deepEqual(meister, ['SPRING 2028 CHAMPION', 'FALL 2028 CHAMPION', 'SPRING 2029 CHAMPION']);
  assert.deepEqual(x.logs, []);
});

test('a date that was planned in December stays, the new matchday moves', () => {
  const x = bereit();
  x.bis('2028-09-10');
  x.engine.startNextSeason(x.s, x.rand);
  x.bis('2028-12-20');
  const tag = L.termine(R.turniere(x.s), 'spring').tage[0], e = sicher(x, { art: 'scrim', club: 13, tag, bo: 5, fokus: 'team' });
  x.bis('2029-01-02');
  assert.equal(e.st, 'accepted');
  assert.ok(!x.l().termine.tage.includes(tag), tag);
  assert.equal(x.l().termine.tage.length, 7);
});

test('days without the add-on over New Year: the league in spring begins anyway, nothing is counted twice', () => {
  const x = bereit();
  x.bis('2028-09-10');
  x.engine.startNextSeason(x.s, x.rand);
  x.bis('2028-11-20');
  x.s.fixtures = x.s.fixtures.filter((f) => f.played);
  x.s.currentDate = '2029-01-12';
  x.engine.nextUserSeries(x.s, x.rand);
  const l = x.l();
  assert.deepEqual([l.teil, l.heute, l.historie.length], ['spring', '2029-01-12', 2]);
  assert.equal(l.tag, l.termine.tage.filter((d) => d < '2029-01-12').length);
  for (const d of l.div) for (const id of d.c) assert.equal(d.tab[id][0], l.tag);
  assert.deepEqual(x.logs, []);
});

test('opened for the first time after the final: the page knows that nothing of it was mine', () => {
  const x = bereit();
  x.bis('2028-05-01');
  x.vonVorn();
  const n = x.post().length;
  x.tu({ art: 's-blick' });
  assert.equal(x.post().length, n, 'no message about a league that is over');
  assert.deepEqual([x.l().zuSpaet, x.l().ko, x.l().titel], [true, 4, []]);
  x.bis('2028-09-10');
  x.engine.startNextSeason(x.s, x.rand);
  assert.deepEqual([x.l().teil, x.l().zuSpaet, x.l().ko], ['fall', false, 0]);
});

test('a save with the one league of before keeps its titles and gets the new one', () => {
  const x = bereit(), rl = x.s.rlhu, l = x.l(), titel = [{ k: 'mvp', div: 0, jahr: 2027, season: 1, datum: '2027-08-01', text: 'ULTIMATE LEAGUE 2027 MVP' }], vorher = l.div.map((d) => d.c);
  Object.assign(l, { v: 1, titel, naechste: 7 });
  delete l.teil;
  l.termine.tage = Array.from({ length: 14 }, (_, i) => R.plusTage('2028-02-02', 7 * i));
  rl.v = 5;
  assert.deepEqual(x.tu({ art: 'start' }), { ok: true });
  const neu = x.l();
  assert.deepEqual([rl.v, neu.v, neu.teil, neu.titel, neu.naechste, neu.termine.tage.length], [R.STAND, 2, 'spring', titel, 7, 7]);
  assert.deepEqual(neu.div.map((d) => d.c), vorher);
  assert.equal(neu.tag, 6);
  x.bis('2028-09-10');
  assert.equal(x.l().ko, 4);
  assert.deepEqual(x.logs, []);
});

// ---- Never stands still ----
test('opened on a day without a match of mine, the league goes on', () => {
  const ohneMich = (x, tag) => { spieler(x.s, ICH).absence = { until: tag }; };
  for (const wann of ['tage', 'ko']) {
    const x = bereit(), { termine } = structuredClone(x.l()), tag = termine[wann].find((d) => d > '2028-02-25');
    x.bis(tag);
    ohneMich(x, tag);
    x.vonVorn();
    x.tu({ art: 's-blick' });
    const l = x.l(), n = termine[wann].indexOf(tag);
    assert.equal(wann === 'ko' ? l.ko : l.tag, n + 1, `${wann}: calculated on the same day`);
    assert.equal(l.offen, null);
    let eigene = 0;
    x.bis('2028-09-10', (fx) => { eigene++; x.engine.simulateFixture(x.s, fx, x.rand); });
    assert.ok(eigene <= 4, String(eigene));
    assert.deepEqual([x.l().tag, x.l().ko], [7, 4]);
    assert.deepEqual(x.logs, []);
  }
});

test('a fault on one day is made up for on the next one, without counting anything twice', () => {
  const x = bereit(), n = x.l().tag, tag = x.l().termine.tage[n], { tab } = x.l().div[1];
  spieler(x.s, ICH).absence = { until: tag };
  x.l().div[1].tab = null;
  x.bis(tag);
  assert.equal(x.l().tag, n);
  x.l().div[1].tab = tab;
  x.bis(R.plusTage(tag, 1));
  assert.equal(x.l().tag, n + 1);
  for (const d of x.l().div) for (const id of d.c) assert.equal(d.tab[id][0], n + 1);
  x.bis('2028-09-10');
  assert.deepEqual([x.l().tag, x.l().ko], [7, 4]);
});

test('a season that began without the add-on gets its league', () => {
  for (const [spaeter, teil, jahr, ende] of [['2028-10-03', 'fall', 2028, '2028-12-31'], ['2028-11-20', 'fall', 2028, '2028-12-31'], ['2029-01-20', 'spring', 2029, '2029-09-10']]) {
    const x = bereit();
    x.bis('2028-09-10');
    naechsteSaison(x.s);
    x.s.currentDate = spaeter;
    x.weiter();
    const l = x.l();
    assert.deepEqual([l.season, l.teil, l.jahr], [3, teil, jahr], spaeter);
    assert.equal(einmal(l), 64);
    assert.equal(l.titel.filter((t) => t.k === 'meister').length, 1, 'the title of the old season stays, once');
    const n = l.termine.tage.filter((d) => d < x.s.currentDate).length;
    assert.deepEqual([l.tag, l.neu], [n, n], spaeter);
    let eigene = 0;
    x.bis(ende, (fx) => { eigene++; x.engine.simulateFixture(x.s, fx, x.rand); });
    assert.ok(eigene > 2, String(eigene));
    assert.deepEqual([l.tag, l.ko], [7, 4]);
    assert.deepEqual(x.logs, []);
  }
});

test('never a league match on an evening that is already taken', () => {
  const x = bereit(), tag = x.l().termine.tage[x.l().tag], n = x.l().tag;
  x.s.rlhu.plan.push({ id: 900, art: 'scrim', st: 'played', tag, gegner: 13, bo: 3, fokus: 'team' });
  x.bis(tag);
  assert.equal(x.partie(), undefined);
  assert.equal(x.l().tag, n + 1, 'calculated without me');
});
