'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const { laufend, ICH, MEIN } = require('./laufend.js');

const leer = (mehr = {}) => ({ plan: [], abst: 30, bekannt: [], wissen: {}, strafe: {}, rivalen: {}, extra: {}, zoff: {}, shows: [], rivalenListe: [], rang: { 1: [], 2: [] }, ...mehr });
const eintrag = (mehr) => ({ id: 1, art: 'scrim', st: 'accepted', tag: '2028-03-01', bo: 5, gegner: 13, meinClub: MEIN, chance: 50, fokus: 'team', ...mehr });
const spieler = (s, id) => s.players.find((p) => p.id === id);

test('away means the same as in the hub: from the first day on, campaigns only on weekends', () => {
  const da = (absence, tag) => R.verfuegbar({ teamId: 1, absence }, tag);
  assert.deepEqual(['2028-03-03', '2028-03-04', '2028-03-05', '2028-03-06', '2028-03-18'].map((tag) => da({ since: '2028-03-01', until: '2028-03-16', weekendsOnly: true }, tag)), [true, false, false, true, true]);
  assert.deepEqual(['2028-02-29', '2028-03-01', '2028-03-16', '2028-03-17'].map((tag) => da({ since: '2028-03-01', until: '2028-03-16' }, tag)), [true, false, false, true]);
  assert.equal(da({ until: '2028-03-16' }, '2028-02-01'), false, 'without a first day it has already begun');
});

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

test('rivals: three at most, own club excluded, changes only when somebody is 15 % ahead', () => {
  const s = laufend();
  const liste = (mehr) => R.rivalenListe(s, leer(mehr));
  assert.deepEqual(liste({ rivalen: { 5: 50, 30: 10, 33: 9, 20: 8, 26: 7 } }), [30, 33, 20], 'the three strongest, never from my own club');
  assert.deepEqual(liste({ rivalen: { 30: 10, 33: 4 } }), [30], 'the others need a bit more than one match');
  assert.deepEqual(liste({ rivalen: { 30: 2 } }), [30], 'the first one does not');
  assert.deepEqual(liste({ rivalen: { 30: 10, 31: 9, 32: 8, 33: 7 } }), [30, 31, 33], 'two per club at most');
  assert.deepEqual(liste({ rivalen: { 30: 10, 33: 9, 20: 8, 26: 8.5 }, rivalenListe: [30, 33, 20] }), [30, 33, 20], 'somebody new has to be clearly ahead');
  assert.deepEqual(liste({ rivalen: { 30: 10, 33: 9, 20: 8, 26: 9.5 }, rivalenListe: [30, 33, 20] }), [30, 26, 33]);
  assert.deepEqual(liste({ rivalen: { 30: 11, 31: 10 }, extra: { 31: 1 }, zoff: { 31: 1.5 } }), [31, 30], 'showmatches and posts count too');
  assert.deepEqual(liste({ rivalen: { 40: 99 } }), [26], 'retired: strongest player of the region instead');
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
  const rl = leer({ rivalenListe: [31, 20], rang: { 1: R.rangStart(s, 1), 2: R.rangStart(s, 2) } });
  const ids = (modus, r = rl) => R.angebote(s, r, modus).map((a) => a.ids);
  assert.deepEqual(ids(1), [[31], [20], [30], [28], [27], [26], [21], [22]], 'both rivals, the next ones above me, two from the region');
  assert.deepEqual(R.angebote(s, rl, 1)[0], { ids: [31], club: 10 });
  assert.deepEqual(ids(2), [[30, 31], [20, 21], [26, 27], [33, 34], [23, 24]], 'clubs of the rivals first, then the strongest');
  spieler(s, 30).teamId = MEIN;
  assert.ok(!R.angebote(s, rl, 1).some((a) => a.ids.includes(30)));
  assert.deepEqual(R.partner(s, '2028-03-01'), [6, 5]);
});

test('after a showmatch the opponent takes a break of 30 days', () => {
  const s = laufend();
  const rl = leer({ rivalenListe: [31], rang: { 1: R.rangStart(s, 1), 2: R.rangStart(s, 2) }, shows: [{ ids: [31], tag: '2028-02-01' }, { ids: [26, 27], tag: '2028-01-24' }] });
  assert.equal(R.pauseBis(rl, [31], '2028-02-23'), '2028-03-02');
  assert.equal(R.pauseBis(rl, [30, 31], '2028-02-23'), '2028-03-02', 'for every pair they are part of');
  assert.equal(R.pauseBis(rl, [31], '2028-03-02'), null);
  assert.equal(R.pauseBis(rl, [26], '2028-02-23'), null, 'over');
  assert.equal(R.pauseBis(rl, [33], '2028-02-23'), null);
  assert.ok(!R.angebote(s, rl, 1).some((a) => a.ids.includes(31)));
  assert.ok(!R.angebote(s, rl, 2).some((a) => a.ids.includes(31)));
  assert.ok(R.angebote(s, rl, 1).some((a) => a.ids.includes(26)));
});

test('posts: the tone decides', () => {
  const s = laufend(), heute = s.currentDate;
  const id = (handle) => ({ a1: 30, a2: 31, b1: 33 }[handle]);
  const post = (nr, mehr) => ({ id: nr, date: heute, kind: 'player', text: '', ...mehr });
  const von = (nr, er, mehr) => post(nr, { authorId: er, targetId: ICH, ...mehr }), mein = (nr, text, mehr) => post(nr, { authorId: ICH, mine: true, text, ...mehr });
  const punkte = (posts, ab = 0, mehr = {}) => { s.social = { posts, ...mehr }; return R.postPunkte(s, ab, id); };
  assert.deepEqual(punkte([von(1, 30, { tone: 'callout' })]), { punkte: { 30: 1.5 }, bis: 1 }, 'attacks me');
  assert.deepEqual(punkte([von(1, 30, { cpCategory: 'rivalry' })]).punkte, { 30: 1.5 }, 'trash talk after a match');
  assert.deepEqual(punkte([mein(1, 'saw @a1 complaining again', { tone: 'callout' })]).punkte, { 30: 2 }, 'I attack somebody');
  assert.deepEqual(punkte([mein(2, '@a1 cute', { tone: 'cocky' }), mein(3, 'mvp? i will take it', { tone: 'cocky' })]).punkte, { 30: 1 }, 'only with a name');
  assert.deepEqual(punkte([mein(5, 'hi', { tone: 'callout', replyTo: 4 }), post(4, { authorId: 33 })]).punkte, { 33: 2 }, 'reply');
  assert.deepEqual(punkte([von(1, 30, { tone: 'respect' }), mein(2, 'love @a2', { tone: 'respect' })]).punkte, { 30: -0.75, 31: -1 }, 'kind words cool it down');
  assert.deepEqual(punkte([mein(1, '@A1 du bist überschätzt'), mein(2, '@a2 respekt, stark gespielt'), mein(3, '@b1 hallo')]).punkte, { 30: 2, 31: -1 }, 'my own words');
  assert.deepEqual(punkte([mein(1, '@a1 was für ein Clown', { tone: 'humble', own: true })]).punkte, { 30: 2 }, 'the hub marks every typed reply as humble');
  assert.deepEqual(punkte([post(1, { authorId: 33, targetId: 30, tone: 'callout' }), post(2, { kind: 'news', targetId: ICH, tone: 'callout' }), mein(3, 'x @nobody', { tone: 'callout' })]), { punkte: {}, bis: 3 }, 'not about me');
  assert.deepEqual(punkte([von(7, 30, { tone: 'callout' })], 7), { punkte: {}, bis: 7 }, 'every post only once');
  assert.deepEqual(punkte([von(7, 30, { tone: 'callout' })], 0, { mine: [mein(8, '@a2', { tone: 'callout' })], archive: [von(7, 30, { tone: 'callout' })] }).punkte, { 30: 1.5, 31: 2 }, 'each list, without duplicates');
  assert.equal(punkte([von(1, 30, { tone: 'callout', date: R.plusTage(heute, -15) })]).punkte[30].toFixed(3), (1.5 * 0.9 ** 2).toFixed(3), 'old posts count less');
  delete s.social;
  assert.deepEqual(R.postPunkte(s, 3, id), { punkte: {}, bis: 3 });
});

test('chance for a showmatch', () => {
  const s = laufend();
  const rl = leer({ rivalenListe: [33, 31] });
  spieler(s, 33).followers = 150000;
  assert.equal(R.showChance(s, rl, [33], null), 82, 'rival with fewer followers');
  assert.equal(R.showChance(s, rl, [30], null), 20, 'four times as many');
  assert.equal(R.showChance(s, rl, [31], null), Math.round(70 - 25 * Math.log2(4 / 3) + 12), 'rival');
  assert.equal(R.showChance(s, leer(), [33], null), 70, 'anybody else');
  assert.equal(R.showChance(s, rl, [30, 31], 5), Math.round(70 - 25 * Math.log2(800 / 160) + 12), 'average of both sides');
  s.players[0].followers = 10;
  assert.equal(R.showChance(s, rl, [30], null), 10, 'never below 10 %');
});

test('what a showmatch brings', () => {
  const s = laufend();
  const e = { art: 'show', gegner: [33], partner: null, aktionen: {}, bo: 7 };
  assert.equal(R.hype(e), 15);
  assert.equal(R.hype({ ...e, aktionen: { ank: 'x', stream: 'x', wort: 'x', clip: 'x' } }), 80);
  const v = Math.round(450000 * 0.035 * 0.65);
  assert.deepEqual(R.showErtrag(s, leer(), e, true), { zuschauer: v, sieg: { follower: Math.round(v * 0.25), geld: 1000 }, niederlage: { follower: Math.round(v * 0.05), geld: 500 } });
  assert.equal(R.showErtrag(s, leer(), e, false).sieg.follower, Math.round(v * 0.25 / 2));
  assert.equal(R.showErtrag(s, leer(), e, false).sieg.geld, 1000, 'the fee stays');
  assert.ok(R.showErtrag(s, leer({ rivalen: { 33: 25 } }), e, true).zuschauer > v * 1.49);
  s.players[0].followers = 1000;
  assert.equal(R.showErtrag(s, leer(), { ...e, gegner: [30] }, true).sieg.follower, 1050, 'capped');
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

// ---- Partners and bootcamps ----
const mitVorteil = (v, mehr = {}, st = 'laeuft') => leer({ ...mehr, partner: { ich: { plaetze: [null, { v, st }, null] }, club: { plaetze: [null, null, null] } } });

test('benefits of partners in scrims', () => {
  const S = (v, ...a) => R.scrimErtrag(...a, v && mitVorteil(v)), was = (v, feld, ...a) => [S(null, ...a)[feld], S(v, ...a)[feld]];
  assert.deepEqual(was('abst', 'abst', 5, 'team', true), [12, 15]);
  assert.deepEqual(was('wissen', 'wir', 5, 'lesen', true), [40, 50]);
  assert.deepEqual(was('geheim', 'sie', 5, 'team', true), [20, 10]);
  assert.deepEqual(was('scrimxp', 'xp', 5, 'ich', true), [300, 450]);
  assert.deepEqual(was('sim', 'abst', 5, 'team', false), [6, 9]);
  assert.deepEqual(was('sim', 'abst', 5, 'team', true), [12, 12], 'only simulated ones');
  assert.deepEqual(R.scrimErtrag(5, 'team', true, mitVorteil('abst', {}, 'geschafft')), R.scrimErtrag(5, 'team', true), 'a finished contract brings nothing any more');
  const s = laufend(), c = (rl) => R.scrimChance(s, rl, 13, '2028-03-01');
  assert.equal(c(mitVorteil('zusagen')) - c(leer()), 10);
  s.teams.find((t) => t.id === 13).lineup = [];
  for (const p of s.players) if (p.teamId === 13) p.rating = 10;
  assert.ok(c(mitVorteil('zusagen')) <= 95, 'the limit stays');
});

test('the fourth evening can be planned', () => {
  const s = laufend(), plan = [['2028-02-28', 'scrim'], ['2028-03-01', 'show']].map(([tag, art], id) => eintrag({ id: 90 + id, tag, art, st: 'accepted' }));
  assert.equal(R.planbar(s, leer({ plan }), '2028-03-02', 1), 'evenings');
  assert.equal(R.planbar(s, mitVorteil('abende', { plan }), '2028-03-02', 1), null);
  assert.equal(R.planbar(s, mitVorteil('abende', { plan }), '2028-03-02', 2), 'evenings');
});

test('benefits of partners at showmatches', () => {
  const s = laufend(), e = { art: 'show', gegner: [33], partner: null, aktionen: {}, bo: 7 }, ohne = R.showErtrag(s, leer(), e), E = (v) => R.showErtrag(s, mitVorteil(v), e);
  assert.equal(E('zuschauer').zuschauer, Math.round(450000 * 0.035 * 0.65 * 1.2));
  assert.deepEqual([E('praemie').sieg.geld, E('praemie').niederlage.geld], [1500, 500], 'only the bonus doubles');
  assert.deepEqual([E('gage').sieg.geld, E('gage').niederlage.geld], [1300, 800], 'only the fee grows');
  assert.equal(E('follower').sieg.follower, Math.round(ohne.zuschauer * 0.25 * 1.15));
  assert.deepEqual([E('trost').sieg.follower, E('trost').niederlage.follower], [ohne.sieg.follower, Math.round(ohne.zuschauer * 0.05 * 2.5)]);
  spieler(s, ICH).followers = 1000;
  assert.equal(R.showErtrag(s, mitVorteil('follower'), { ...e, gegner: [30] }).sieg.follower, 1050, 'the cap stays');
  const t = laufend(), C = (v, id) => R.showChance(t, mitVorteil(v, { rivalenListe: [33] }), [id], null);
  spieler(t, 33).followers = 420000;
  const basis = R.showChance(t, leer({ rivalenListe: [33] }), [33], null);
  assert.deepEqual([C('rivale', 33) - basis, C('zusage', 33) - basis], [15, 0]);
  assert.deepEqual([C('rivale', 34), C('zusage', 34)], [70, 80]);
});

test('hype keeps its start and its clip when the partner leaves before the match', () => {
  const offen = { aktionen: {} }, rl = mitVorteil('hype');
  assert.deepEqual([R.hype(offen), R.hype(offen, rl), R.hype({ ...offen, st: 'accepted' }, rl), R.hype({ ...offen, st: 'accepted', basis: 30 }, leer())], [15, 30, 15, 30]);
  assert.equal(R.hype({ st: 'accepted', aktionen: { clip: 'x' }, extra: 10 }), 40);
  assert.equal(R.hype({ st: 'accepted', basis: 30, extra: 10, aktionen: { ank: 'x', stream: 'x', wort: 'x', clip: 'x' } }), 100, 'never more than 100');
});

test('a bootcamp needs a free week, two days of notice and four weeks since the last one', () => {
  const s = laufend(), W = (rl = leer(), x = s) => Object.fromEntries(R.campWochen(x, rl).map((w) => [w.montag, w.grund]));
  s.duels.events = [];
  assert.deepEqual(W(), { '2028-02-21': 'soon', '2028-02-28': null, '2028-03-06': null, '2028-03-13': null, '2028-03-20': 'locked' });
  assert.equal(R.campWochen(s, leer())[4].turnier.name, 'Open 4');
  assert.equal(W(leer({ plan: [eintrag({ tag: '2028-03-08', st: 'waiting' })] }))['2028-03-06'], 'taken');
  assert.equal(W(leer({ plan: [eintrag({ tag: '2028-03-08', st: 'declined' })] }))['2028-03-06'], null);
  assert.deepEqual(Object.values(W(leer({ campEnde: '2028-02-13' }))), ['soon', 'rest', 'rest', null, 'locked']);
  assert.equal(W(leer({ camp: { montag: '2028-03-06' } }))['2028-03-06'], 'camp');
  const weg = laufend();
  weg.duels.events = [];
  spieler(weg, ICH).absence = { until: '2028-02-28' };
  assert.deepEqual([W(leer(), weg)['2028-02-28'], W(leer(), weg)['2028-03-06']], ['away', null]);
  const knapp = laufend();
  knapp.duels.events = [];
  knapp.currentDate = '2028-02-27';
  assert.equal(W(leer(), knapp)['2028-02-28'], 'soon');
  assert.equal(R.planbar(s, leer({ camp: { montag: '2028-03-06' } }), '2028-03-08', 1), 'camp', 'nothing else fits into a booked week');
});

test('price and result of a bootcamp', () => {
  const s = laufend();
  assert.deepEqual([0, 1, 2].map((o) => R.campPreis(s, leer(), o)), [5000, 30000, 60000]);
  assert.equal(R.campPreis(s, mitVorteil('rabatt'), 1), 24000);
  assert.deepEqual(R.campErtrag(s, leer(), 2), { abst: 60, wissen: 40, clubs: [13, 15], xp: 1000, st: 2 });
  assert.equal(R.campErtrag(s, mitVorteil('camp'), 1).abst, 60);
  s.events = s.events.filter((e) => e.id !== 204);
  assert.deepEqual([R.campErtrag(s, leer(), 2).wissen, R.campErtrag(s, leer(), 2).clubs], [0, []], 'no group, no knowledge');
  s.economy = 'classic';
  assert.equal(R.campPreis(s, leer(), 0), 150000);
});

test('the extra strength of a bootcamp goes up to +4, in the next tournaments only', () => {
  const s = laufend(), fx = { eventId: 204, homeId: MEIN, awayId: 13 }, b = (campBonus, mehr = { abst: 90, wissen: { 13: { wir: 90, sie: 0 } } }, f = fx) => R.bonus(s, leer({ ...mehr, campBonus }), f, ICH);
  assert.equal(b(undefined), 3);
  assert.equal(b({ rest: 1, events: [] }), 4);
  assert.equal(b({ rest: 0, events: [204] }), 4);
  assert.equal(b({ rest: 0, events: [203] }), 3);
  assert.equal(b({ rest: 1, events: [] }, { abst: 0 }), 1);
  assert.equal(b({ rest: 1, events: [] }, {}, { ...fx, kickoff: true }), 0);
  assert.equal(R.bonus(s, leer({ campBonus: { rest: 1, events: [] } }), fx, 20), 0, 'not for the other side');
});

// ---- The own staff (W-0005) ----
const team = (mehr = {}) => ({ monat: '2028-02', leute: { cutter: null, thumb: null, social: null, analyst: null }, ton: 'respekt', ziel: { event: null, clubs: [] }, pause: false, post: null, ...mehr });
const mitAnalyst = (stufe, clubs, mehr = {}) => team({ leute: { ...team().leute, analyst: stufe }, ziel: { event: 204, clubs }, ...mehr });

test('without staff every number is the same as before', () => {
  const s = laufend(), fx = { eventId: 204, homeId: MEIN, awayId: 13 };
  for (const rl of [leer({ abst: 90 }), leer({ abst: 90, team: team() })]) {
    assert.equal(R.bonus(s, rl, fx, ICH), 3);
    assert.equal(R.showChance(s, rl, [33], null), 70);
    assert.equal(R.vorbereitet(rl, 204, 13), false);
  }
});

test('the analyst gives one step against the chosen clubs, in the group and later', () => {
  const s = laufend(), b = (t, mehr = {}, id = ICH) => R.bonus(s, leer({ team: t }), { eventId: 204, homeId: MEIN, awayId: 13, stage: 'group', ...mehr }, id);
  const eins = mitAnalyst(0, [13]);
  assert.deepEqual([b(eins), b(eins, { stage: 'final' }), b(eins, { homeId: 13, awayId: MEIN }), b(eins, {}, 5)], [1, 1, 1, 1]);
  assert.equal(b(eins, { awayId: 15 }), 0, 'not against others');
  assert.equal(b(eins, { eventId: 205 }), 0, 'not at another tournament');
  assert.equal(b(eins, {}, 20), 0, 'not for the other side');
  assert.equal(b(eins, { kickoff: true }), 0);
});

test('analyst and bootcamp together are one step', () => {
  const s = laufend(), fx = { eventId: 204, homeId: MEIN, awayId: 13 }, b = (mehr) => R.bonus(s, leer({ abst: 85, ...mehr }), fx, ICH), campBonus = { rest: 1, events: [] };
  assert.deepEqual([b({}), b({ campBonus }), b({ team: mitAnalyst(0, [13]) }), b({ campBonus, team: mitAnalyst(0, [13]) })], [3, 4, 4, 4]);
});

test('a break and letting go take the step away at once', () => {
  assert.equal(R.vorbereitet({ team: mitAnalyst(2, [13]) }, 204, 13), true);
  assert.equal(R.vorbereitet({ team: mitAnalyst(2, [13], { pause: true }) }, 204, 13), false);
  assert.equal(R.vorbereitet({ team: mitAnalyst(null, [13]) }, 204, 13), false);
});

test('after a change from level 3 to level 1 only the first club counts', () => {
  const clubs = (stufe) => [13, 15, 14].filter((id) => R.vorbereitet({ team: mitAnalyst(stufe, [13, 15, 14]) }, 204, id));
  assert.deepEqual([0, 1, 2].map(clubs), [[13], [13, 15], [13, 15, 14]]);
});

test('a respectful manager raises the chance by 5, the limit of 95 stays', () => {
  const s = laufend(), social = { ...team().leute, social: 0 }, C = (t, mehr = {}) => R.showChance(s, leer({ team: t, ...mehr }), [33], null);
  assert.equal(C(team({ leute: social })), 75);
  assert.equal(C(team({ leute: social, ton: 'frech' })), 70);
  assert.equal(C(team({ leute: social, pause: true })), 70);
  assert.equal(C(team({ leute: social }), { rivalenListe: [33], partner: { ich: { plaetze: [{ st: 'laeuft', v: 'rivale' }] }, club: { plaetze: [] } } }), 95);
});

test('the season ends with its last tournament, also if that is a World Cup or a duel after the Worlds', () => {
  const s = { currentDate: '2029-09-01', season: 3, events: [{ kind: 'worlds', startDate: '2029-09-17', endDate: '2029-09-24' }], duels: { events: [{ kind: 'finals', startDate: '2029-09-25', endDate: '2029-09-27' }] }, intl: { cups: [] } };
  assert.equal(R.saisonEnde(s), '2029-09-27');
  s.intl.cups.push({ season: 3, startDate: '2029-10-05', endDate: '2029-10-17' }, { season: 4, startDate: '2030-10-05', endDate: '2030-10-17' });
  assert.equal(R.saisonEnde(s), '2029-10-17');
  assert.equal(R.saisonEnde({ currentDate: '2029-09-01' }), '2029-09-01');
});

// ---- Names, length and calling off ----
test('where players meet, a side is called like its players', () => {
  const s = laufend(), fx = (stage, a, b) => ({ rlhu: 1, stage, homeId: MEIN, awayId: 10, lineups: { [MEIN]: a, 10: b } });
  assert.deepEqual(R.seitenName(s, fx('showmatch', [ICH], [30]), 10), { name: 'A1', abbrev: 'A1' });
  assert.deepEqual(R.seitenName(s, fx('showmatch', [ICH, 5], [30, 31]), MEIN), { name: 'Ich & Fünf', abbrev: 'Ich & Fünf' });
  assert.deepEqual(R.seitenName(s, fx('mans', [ICH, 5, 6], [30, 31, 32]), 10), { name: 'Team A1', abbrev: 'A1' });
  for (const [stage, rlhu] of [['scrim', 1], ['league', 'l1'], ['showmatch', undefined]]) assert.equal(R.seitenName(s, { ...fx(stage, [ICH], [30]), rlhu }, 10), null);
  assert.equal(R.seitenName(s, null, 10), null);
  assert.equal(R.seitenName(s, fx('showmatch', [ICH], [999]), 10), null);
  assert.equal(R.seitenName(s, fx('showmatch', [ICH], [30]), 13), null);
});

test('names are shortened until they fit into the score board of the game', () => {
  for (const [namen, kurz] of [[['zen'], 'zen'], [['Firstkiller'], 'Firstkiller'], [['M0nkey M00n'], 'M0nkey'], [['Apples_on_Anxiety'], 'Apples'], [['ApparentlyJack'], 'Apparently'], [['zen', 'Vatira'], 'zen & Vati'], [['MecryTv', 'Sad'], 'Mec & Sad'], [['漢字漢字漢字'], '漢字漢字漢']]) assert.equal(R.tafelName(namen), kurz);
  assert.ok(R.tafelName(['Wwwwwwwwwwwwwwww', 'Mmmmmmmmmmmmmmm']).length > 4);
});

test('a best of 3 brings fewer viewers than the longer ones', () => {
  const s = laufend(), n = (bo) => R.showErtrag(s, leer(), { art: 'show', gegner: [33], partner: null, aktionen: {}, bo }).zuschauer;
  assert.equal(n(5), n(7));
  assert.ok(Math.abs(n(3) / n(5) - 0.7) < 0.01, `${n(3)} ${n(5)}`);
});

test('every reason for calling off has its own price', () => {
  const s = laufend(), rl = leer(), preis = (warum) => R.absage(s, rl, warum);
  assert.equal(preis('krank').ab, 1500);
  assert.deepEqual([preis('turnier').ab, preis('turnier').sauer], [0, 30], 'the 1v1 Open is near');
  assert.equal(preis('technik').ab, 3000);
  assert.ok(preis('lust').ab === 6000 && preis('lust').streit > 0);
  for (const x of ['', undefined, 'toString']) assert.equal(preis(x), null);
  rl.krank = '2028-02-01';
  assert.deepEqual([preis('krank').ab, preis('krank').gelogen], [6000, true], 'nobody believes it twice');
  rl.krank = '2027-11-01';
  assert.equal(preis('krank').ab, 1500);
  s.currentDate = '2028-05-01';
  assert.equal(preis('turnier'), null, 'no tournament near');
});
