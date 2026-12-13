'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const { laufend, ICH, MEIN } = require('./laufend.js');

const leer = (mehr = {}) => ({ plan: [], abst: 30, bekannt: [], wissen: {}, strafe: {}, rivalen: {}, extra: {}, rivale: null, rang: { 1: [], 2: [] }, ...mehr });
const eintrag = (mehr) => ({ id: 1, art: 'scrim', st: 'accepted', tag: '2028-03-01', bo: 5, gegner: 13, meinClub: MEIN, chance: 50, fokus: 'team', ...mehr });
const spieler = (s, id) => s.players.find((p) => p.id === id);

test('days, weeks and the fixed random numbers', () => {
  assert.equal(R.plusTage('2028-02-28', 2), '2028-03-01');
  assert.equal(R.montag('2028-02-23'), '2028-02-21');
  assert.equal(R.montag('2028-02-27'), '2028-02-21');
  assert.equal(R.montag('2028-02-28'), '2028-02-28');
  assert.equal(R.tageBis('2028-02-23', '2028-03-25'), 31);
  assert.equal(R.zufall('a'), R.zufall('a'));
  const viele = Array.from({ length: 4000 }, (_, i) => R.zufall(`x|${i}`));
  assert.ok(viele.every((x) => x >= 0 && x < 1));
  assert.ok(Math.abs(viele.reduce((a, b) => a + b) / 4000 - 0.5) < 0.03);
});

test('tournament days are locked, the days next to them are free', () => {
  const s = laufend();
  for (const [tag, name] of [['2028-03-24', null], ['2028-03-25', 'Open 4'], ['2028-03-27', 'Open 4'], ['2028-03-28', null], ['2028-03-04', 'RLCS 1v1 Open'], ['2028-03-10', null], ['2028-07-02', 'World Cup'], ['2028-09-14', 'World Championship']]) {
    assert.equal(R.sperre(s, tag)?.name ?? null, name, tag);
  }
  assert.equal(R.freiAb(s, '2028-03-25'), '2028-03-28');
  assert.equal(R.freiAb(s, '2028-02-23'), '2028-02-23');
});

test('three evenings a week, a showmatch costs two', () => {
  const rl = leer({ plan: [eintrag({ id: 1, tag: '2028-02-28' }), eintrag({ id: 2, art: 'show', st: 'waiting', tag: '2028-03-05' }), eintrag({ id: 3, st: 'declined', tag: '2028-03-01' }), eintrag({ id: 4, st: 'cancelled', tag: '2028-03-02' }), eintrag({ id: 5, st: 'played', tag: '2028-03-06' })] });
  assert.equal(R.abende(rl, '2028-03-01'), 3);
  assert.equal(R.abende(rl, '2028-03-01', 2), 1);
  assert.equal(R.abende(rl, '2028-03-12'), 1);
});

test('which days can be planned', () => {
  const s = laufend();
  const rl = leer({ plan: [eintrag({ tag: '2028-03-01' })] });
  for (const [tag, kosten, grund] of [['2028-02-24', 1, 'soon'], ['2028-02-25', 1, null], ['2028-03-01', 1, 'taken'], ['2028-03-02', 2, null], ['2028-03-04', 1, 'locked'], ['2028-03-26', 1, 'locked'], ['2028-03-27', 1, 'late']]) {
    assert.equal(R.planbar(s, rl, tag, kosten), grund, `${tag} ${kosten}`);
  }
  rl.plan.push(eintrag({ id: 2, tag: '2028-02-29' }));
  assert.equal(R.planbar(s, rl, '2028-03-02', 2), 'evenings');
  assert.equal(R.planbar(s, rl, '2028-03-02', 1), null);
  spieler(s, ICH).absence = { until: '2028-03-02' };
  assert.equal(R.planbar(s, rl, '2028-03-02', 1), 'away');
  assert.equal(R.planbar(s, rl, '2028-03-03', 1), null);
  const ende = { ...laufend(), currentDate: '2028-09-01' };
  assert.equal(R.planbar(ende, leer(), '2028-09-19', 1), 'late', 'not beyond the last tournament');
});

test('line-up: always me and the two strongest available teammates', () => {
  const s = laufend();
  assert.deepEqual(R.aufstellung(s, '2028-03-01'), [ICH, 6, 5]);
  spieler(s, 6).absence = { until: '2028-03-01' };
  assert.deepEqual(R.aufstellung(s, '2028-03-01'), [ICH, 5, 8]);
  assert.deepEqual(R.aufstellung(s, '2028-03-02'), [ICH, 6, 5]);
  spieler(s, 5).absence = { until: '2028-03-09' };
  assert.equal(R.aufstellung(s, '2028-03-01'), null);
});

test('scrim clubs: own region, complete teams, next group first', () => {
  const s = laufend();
  assert.deepEqual(R.scrimClubs(s), [15, 13, 14]);
  assert.deepEqual(R.gruppe(s).clubs, [13, 15]);
  s.events[2].groups[0].seeds = [13, 15];
  assert.equal(R.gruppe(s), null);
});

test('chance for a scrim', () => {
  const s = laufend(), tag = '2028-03-01';
  const laune = (c) => R.laune(s, c, tag);
  assert.ok(laune(13) >= -20 && laune(13) <= 10);
  assert.equal(R.laune(s, 13, '2028-02-28'), R.laune(s, 13, '2028-03-05'), 'same mood all week');
  const erwartet = (c, grund) => Math.max(15, Math.min(95, Math.round(grund + laune(c))));
  assert.equal(R.scrimChance(s, leer(), 14, tag), erwartet(14, 90));
  assert.equal(R.scrimChance(s, leer(), 13, tag), erwartet(13, 75), 'same group');
  assert.equal(R.scrimChance(s, leer(), 15, tag), erwartet(15, 75 - 3 * 9), 'stronger: 94 against 85');
  const rl = leer({ plan: [eintrag({ st: 'played', gegner: 14, tag: '2028-02-20' }), eintrag({ id: 2, st: 'played', gegner: 14, tag: '2028-02-01' })], strafe: { 14: '2028-03-05' } });
  assert.equal(R.scrimChance(s, rl, 14, tag), erwartet(14, 70), 'one recent scrim and one cancelled');
});

test('reward for a scrim', () => {
  assert.deepEqual(R.scrimErtrag(5, 'team', true), { abst: 12, wir: 20, sie: 20, xp: 100, kickoff: false });
  assert.deepEqual(R.scrimErtrag(5, 'lesen', true), { abst: 6, wir: 40, sie: 20, xp: 100, kickoff: false });
  assert.deepEqual(R.scrimErtrag(5, 'ich', true), { abst: 6, wir: 20, sie: 20, xp: 300, kickoff: false });
  assert.deepEqual(R.scrimErtrag(5, 'kick', true), { abst: 6, wir: 20, sie: 20, xp: 100, kickoff: true });
  assert.deepEqual(R.scrimErtrag(7, 'team', true), { abst: 17, wir: 28, sie: 28, xp: 140, kickoff: false });
  assert.deepEqual(R.scrimErtrag(3, 'team', false), { abst: 4, wir: 6, sie: 6, xp: 30, kickoff: false });
});

test('strength bonus: only in 3v3 RLCS matches of the own club, three at most', () => {
  assert.deepEqual([0, 39, 40, 64, 65, 84, 85, 100].map(R.bonusStufe), [0, 0, 1, 1, 2, 2, 3, 3]);
  const s = laufend(), fx = s.fixtures[2];
  const b = (rl, f, id) => R.bonus(s, leer(rl), f, id);
  assert.equal(b({ abst: 70 }, fx, 5), 2);
  assert.equal(b({ abst: 70 }, fx, 20), 0);
  assert.equal(b({ abst: 70, wissen: { 13: { wir: 80, sie: 79 } } }, fx, 5), 3);
  assert.equal(b({ abst: 90, wissen: { 13: { wir: 90, sie: 80 } } }, fx, 5), 3);
  assert.equal(b({ wissen: { 13: { wir: 0, sie: 80 } } }, fx, 20), 1);
  assert.equal(b({ abst: 90, wissen: { 14: { wir: 90, sie: 90 } } }, fx, 20), 0, 'knowledge about another club');
  for (const anders of [{ eventId: null, kickoff: true }, { eventId: null, duelId: 3 }, { eventId: null, wcId: 3 }, { homeId: 14 }]) assert.equal(b({ abst: 90 }, { ...fx, ...anders }, 5), 0, JSON.stringify(anders));
});

test('rival: points across the whole career', () => {
  const s = laufend(), alle = R.begegnungen(s, s.seasonHistory), p = R.rivalenPunkte(alle);
  assert.equal(p[20], 1, 'group');
  assert.equal(p[30].toFixed(2), (2 + 2 + 1 + 3 * 0.7).toFixed(2), 'semifinal lost in the decider, final in an earlier season');
  assert.equal(p[33].toFixed(2), ((2 * 2 + 2) * 0.7).toFixed(2), 'lost 1v1 semifinal in an earlier season');
  assert.equal(p[5], undefined, 'teammates do not count');
  assert.deepEqual(alle[30], { p: p[30], s: 1, n: 1, a: 4, b: 2, l: [['2028-02-21', 'Lyon Major', 1, 2], ['2027-02-01', '', 1, 0]] });
  assert.deepEqual(R.bilanzen(alle)[30], { s: 1, n: 1, a: 4, b: 2, l: alle[30].l });
});

test('rival: own club excluded, changes only when somebody is 15 % ahead', () => {
  const s = laufend();
  assert.equal(R.rivale(s, leer({ rivalen: { 5: 50, 30: 10, 31: 9 } })), 30);
  assert.equal(R.rivale(s, leer({ rivalen: { 30: 11, 31: 10 }, rivale: 31 })), 31);
  assert.equal(R.rivale(s, leer({ rivalen: { 30: 11.6, 31: 10 }, rivale: 31 })), 30);
  assert.equal(R.rivale(s, leer({ rivalen: { 30: 11, 31: 10 }, extra: { 31: 2.5 } })), 31);
  assert.equal(R.rivale(s, leer({ rivalen: { 40: 99 } })), 26, 'retired: strongest player of the region instead');
  spieler(s, 31).teamId = MEIN;
  assert.equal(R.rivale(s, leer({ rivalen: { 30: 5, 31: 10 }, rivale: 31 })), 30);
  assert.equal(R.rivalitaet(leer({ rivalen: { 30: 11 }, extra: { 30: 2.5 } }), [30]), 54);
  assert.equal(R.rivalitaet(leer({ rivalen: { 30: 60 } }), [30, 31]), 100);
});

test('ranking: sorted by rating, I am always in it, nobody twice', () => {
  const s = laufend();
  const eins = R.rangStart(s, 1);
  assert.deepEqual(eins.slice(0, 7).map((z) => z.k), [26, 27, 28, 30, 31, 'ich', 33]);
  assert.ok(!eins.some((z) => [40, 41, ICH].includes(z.k)));
  const zwei = R.rangStart(s, 2);
  assert.deepEqual(zwei.map((z) => z.k), [15, 10, 11, 'ich', 13, 14]);
  for (let i = 0; i < 30; i++) s.players.push({ ...spieler(s, 30), id: 600 + i, rating: 96 });
  const voll = R.rangStart(s, 1);
  assert.equal(voll.length, 20);
  assert.equal(voll[19].k, 'ich');
});

test('ranking: retired players drop out, the best one not listed joins', () => {
  const s = laufend();
  const liste = R.rangStart(s, 1);
  spieler(s, 26).retired = true;
  spieler(s, 27).teamId = -1;
  const neu = R.rangPflegen(s, liste, 1);
  assert.ok(!neu.some((z) => z.k === 26 || z.k === 27));
  assert.equal(new Set(neu.map((z) => z.k)).size, neu.length);
});

test('ranking: once a week two neighbours play, never with me', () => {
  const s = laufend();
  let rang = { 1: R.rangStart(s, 1), 2: R.rangStart(s, 2) };
  for (let i = 0; i < 40; i++) rang = R.rangWoche(s, rang, R.plusTage('2028-02-28', i * 7));
  for (const m of [1, 2]) {
    const spiele = rang[m].reduce((n, z) => n + z.s + z.n, 0);
    assert.equal(spiele, 80, `mode ${m}`);
    const ich = rang[m].find((z) => z.k === 'ich');
    assert.deepEqual([ich.s, ich.n], [0, 0]);
  }
});

test('ranking after my showmatch', () => {
  const liste = ['a', 'b', 'c', 'd', 'e', 'ich', 'f', 'g'].map((k) => ({ k, s: 0, n: 0 }));
  const folge = (g, sieg) => R.rangNachShow(liste, g, sieg).map((z) => z.k).join('');
  assert.equal(folge('d', true), 'abcichdefg');
  assert.equal(folge('a', true), 'abichcdefg', 'three places at most');
  assert.equal(folge('f', true), 'abcdeichfg');
  assert.equal(folge('f', false), 'abcdefichg');
  assert.equal(folge('a', false), 'abcdeichfg');
  assert.equal(folge('x', false), 'abcdefichg', 'not listed counts as below');
  const neu = R.rangNachShow(liste, 'd', true);
  assert.deepEqual([neu.find((z) => z.k === 'ich'), neu.find((z) => z.k === 'd')], [{ k: 'ich', s: 1, n: 0 }, { k: 'd', s: 0, n: 1 }]);
  assert.equal(liste[5].s, 0, 'the old list stays');
});

test('opponents on offer', () => {
  const s = laufend();
  const rl = leer({ rivalen: { 31: 10 }, rivale: 31, rang: { 1: R.rangStart(s, 1), 2: R.rangStart(s, 2) } });
  const eins = R.angebote(s, rl, 1);
  assert.deepEqual(eins.map((a) => a.ids), [[31], [30], [28], [26]], 'rival, two above me (the rival is already there), best of the region');
  assert.deepEqual(eins[0], { ids: [31], club: 10 });
  assert.deepEqual(R.angebote(s, rl, 2).map((a) => a.ids), [[30, 31], [26, 27], [33, 34]]);
  spieler(s, 30).teamId = MEIN;
  assert.ok(!R.angebote(s, rl, 1).some((a) => a.ids.includes(30)));
  assert.deepEqual(R.partner(s, '2028-03-01'), [6, 5]);
});

test('chance for a showmatch', () => {
  const s = laufend(), tag = '2028-03-11';
  const rl = leer({ rivale: 31 });
  assert.equal(R.showChance(s, rl, [33], null, tag), 70, 'fewer followers');
  assert.equal(R.showChance(s, rl, [30], null, tag), 20, 'four times as many');
  assert.equal(R.showChance(s, rl, [31], null, tag), Math.round(70 - 25 * Math.log2(4 / 3) + 12), 'rival');
  assert.equal(R.showChance(s, leer({ plan: [eintrag({ art: 'show', st: 'played', gegner: [33], tag: '2028-02-20' })] }), [33], null, tag), 50);
  assert.equal(R.showChance(s, rl, [30, 31], 5, tag), Math.round(70 - 25 * Math.log2(800 / 160) + 12), 'average of both sides');
  s.players[0].followers = 10;
  assert.equal(R.showChance(s, rl, [30], null, tag), 10, 'never below 10 %');
});

test('what a showmatch brings', () => {
  const s = laufend();
  const e = { art: 'show', gegner: [33], partner: null, aktionen: {}, bo: 7 };
  assert.equal(R.hype(e), 15);
  assert.equal(R.hype({ ...e, aktionen: { ank: 'x', stream: 'x', wort: 'x', clip: 'x' } }), 80);
  const v = Math.round(450000 * 0.035 * 0.65);
  assert.deepEqual(R.showErtrag(s, leer(), e, true), { zuschauer: v, sieg: { follower: Math.round(v * 0.45), geld: 2000 }, niederlage: { follower: Math.round(v * 0.1), geld: 800 } });
  assert.equal(R.showErtrag(s, leer(), e, false).sieg.follower, Math.round(v * 0.45 / 2));
  assert.equal(R.showErtrag(s, leer(), e, false).sieg.geld, 2000, 'the fee stays');
  assert.ok(R.showErtrag(s, leer({ rivalen: { 33: 25 } }), e, true).zuschauer > v * 1.49);
  s.players[0].followers = 1000;
  assert.equal(R.showErtrag(s, leer(), { ...e, gegner: [30] }, true).sieg.follower, 2100, 'capped');
  s.economy = 'classic';
  assert.equal(R.showErtrag(s, leer(), e, true).niederlage.geld % 3000, 0);
});

test('answers are fixed and follow the chance', () => {
  const s = laufend(), rl = leer();
  const viele = Array.from({ length: 400 }, (_, i) => R.antwort(s, rl, eintrag({ id: i, st: 'waiting', chance: 70 })));
  assert.deepEqual(R.antwort(s, rl, eintrag({ id: 7, chance: 70 })), viele[7]);
  const ja = viele.filter((a) => a.zu).length;
  assert.ok(ja > 250 && ja < 310, String(ja));
  const nein = viele.filter((a) => !a.zu), mit = nein.filter((a) => a.ersatz);
  assert.ok(nein.every((a) => R.GRUENDE.includes(a.grund)));
  assert.ok(mit.length / nein.length > 0.45 && mit.length / nein.length < 0.75, String(mit.length / nein.length));
  assert.ok(mit.every((a) => a.ersatz > '2028-03-01' && a.ersatz <= '2028-03-08' && !R.sperre(s, a.ersatz)));
});

test('another day is only suggested if the match is possible then', () => {
  const s = laufend(), rl = leer();
  spieler(s, 5).absence = spieler(s, 8).absence = { until: '2028-03-20' };
  const viele = Array.from({ length: 60 }, (_, i) => R.antwort(s, rl, eintrag({ id: i, st: 'waiting', chance: 0 })));
  assert.ok(viele.every((a) => !a.zu && !a.ersatz));
});

test('a tournament without a date does not end the season', () => {
  const s = laufend();
  s.events.push({ id: 299, kind: 'open', name: 'Later' });
  assert.equal(R.pruefe(s, eintrag()), null);
  assert.equal(R.saisonEnde(s), '2028-09-18');
});

test('daily check', () => {
  const s = laufend();
  const show = (mehr) => eintrag({ art: 'show', gegner: [31], partner: null, ...mehr });
  const ok = (e, erwartet, aenderung = () => {}) => { const t = laufend(); aenderung(t); assert.equal(R.pruefe(t, e), erwartet, JSON.stringify(erwartet)); };
  assert.equal(R.pruefe(s, eintrag()), null);
  assert.equal(R.pruefe(s, show()), null);
  ok(eintrag(), 'club', (t) => { t.userTeamId = 13; });
  ok(show(), null, (t) => { t.userTeamId = 13; spieler(t, ICH).teamId = 13; });
  ok(show({ gegner: [30, 31], partner: 5 }), 'club', (t) => { t.userTeamId = 13; });
  ok(show({ gegner: [30, 31], partner: 5 }), 'partner', (t) => { spieler(t, 5).teamId = 13; });
  ok(show({ gegner: [30, 31], partner: 5 }), 'partner', (t) => { spieler(t, 5).absence = { until: '2028-03-01' }; });
  ok(show(), 'opponent', (t) => { spieler(t, 31).retired = true; });
  ok(show(), 'opponent', (t) => { spieler(t, 31).teamId = -1; });
  ok(show(), 'opponent', (t) => { spieler(t, 31).teamId = MEIN; });
  ok(eintrag(), 'opponent', (t) => { t.teams = t.teams.filter((c) => c.id !== 13); });
  ok(eintrag(), 'away', (t) => { spieler(t, ICH).absence = { until: '2028-03-01' }; });
  ok(eintrag(), 'lineup', (t) => { spieler(t, 5).absence = spieler(t, 6).absence = { until: '2028-03-01' }; });
  ok(eintrag({ tag: '2028-03-05' }), 'locked');
  ok(eintrag({ tag: '2028-10-05' }), 'season');
  ok(eintrag(), 'club', (t) => { t.userTeamId = -1; });
});
