'use strict';
// The page "Mans" with the real main process behind it.
const test = require('node:test');
const assert = require('node:assert/strict');
const { reiter, pause } = require('./reiter.js');
const { ICH, MEIN } = require('./laufend.js');
const R = require('../addon/regeln.js');

const mans = async (o) => { const x = await reiter(o); await x.klick('Mans'); await pause(); return Object.assign(x, { m: x.s.rlhu.mans }); };
const warte = async (f) => { for (let i = 0; i < 40 && !f(); i++) await pause(); assert.ok(f(), 'did not happen'); };

test('the first visit prepares the ranking once, then everything is open', async () => {
  const x = await mans();
  assert.deepEqual(x.aktionen.map((a) => a.art), ['mans']);
  for (const text of ['2 Mans', '4 Mans', '6 Mans', 'Placement: 0 of 5 rounds', 'Open tonight', 'Rounds left today: 3', 'Evenings free: 3 of 3', 'None yet. After five rounds you have your rank.', 'You are in here after your first round.']) assert.ok(x.text().includes(text), text);
  assert.equal(x.alleVon('.rlhu-u-ma-li').length, 1);
  assert.deepEqual(x.fehler, []);
});

test('from the queue to the result, a better captain picks first', async () => {
  const x = await mans();
  x.m.tab[ICH][2][0] = 2000;
  await x.neu();
  await x.klick('los');
  await warte(() => x.text().includes('You are captain, your turn'));
  assert.match(x.text(), /Pick one player\./);
  const waehlbar = x.alleVon('.rlhu-u-ma-waehlbar');
  assert.equal(waehlbar.length, 4);
  const id = Number(waehlbar[2].dataset.f.slice(4));
  await x.klick(`nimm${id}`);
  await warte(() => !!x.m.offen);
  assert.deepEqual(x.m.offen.teams[0].slice(0, 2), [ICH, id]);
  assert.deepEqual(x.aktionen.at(-1), { art: 'mans-start', n: 3, runde: 1, meine: [id] });
  await warte(() => x.hat('sim'));
  assert.match(x.text(), /Chance to win/);
  assert.match(x.text(), /Leave, costs 30 MMR/);
  await x.klick('sim');
  for (const text of ['6 Mans, round 1 of 3', 'Won', 'Game 2', '20 XP for you, simulated counts half.', 'Rounds left today: 2', '+']) assert.ok(x.text().includes(text), text);
  await x.klick('schluss');
  assert.match(x.text(), /Join the queue/);
  assert.match(x.text(), /against /);
  assert.deepEqual(x.fehler, []);
});

test('who is not captain only watches, and cannot pick', async () => {
  const x = await mans();
  for (const z of x.m.tab[ICH]) z[0] = 500;
  await x.neu();
  await x.klick('modus2');
  await x.klick('los');
  await warte(() => !!x.m.offen);
  assert.equal(x.aktionen.at(-1).n, 2);
  assert.deepEqual(x.aktionen.at(-1).meine, []);
  assert.equal(x.alleVon('.rlhu-u-ma-waehlbar').length, 0);
});

test('leaving the queue costs nothing, another page ends it', async () => {
  const x = await mans({ ruhig: false });
  await x.klick('los');
  assert.match(x.text(), /1 of 6 are here/);
  assert.equal(x.knopf('modus1').attr.disabled, '');
  await x.klick('raus');
  assert.match(x.text(), /Join the queue/);
  await x.klick('los');
  await x.klick('Scrims');
  await x.klick('Mans');
  assert.match(x.text(), /Join the queue/);
  await new Promise((f) => setTimeout(f, 700));
  assert.match(x.text(), /Join the queue/, 'the timer is gone');
  assert.equal(x.m.offen, null);
  assert.deepEqual(x.m.tage, []);
});

test('after three rounds and after leaving it is over for today', async () => {
  const x = await mans();
  await x.klick('modus1');
  for (let i = 0; i < 3; i++) { await x.klick('los'); await warte(() => !!x.m.offen && x.hat('sim')); await x.klick('sim'); }
  assert.match(x.text(), /That is enough for today/, 'already in the head');
  assert.equal(x.hat('los'), false);
  await x.klick('schluss');
  assert.match(x.text(), /Three rounds in one evening are enough. Won: 3/);
  const y = await mans();
  await y.klick('los');
  await warte(() => y.hat('gehen') || y.alleVon('.rlhu-u-ma-waehlbar').length > 0);
  while (!y.m.offen) { if (y.alleVon('.rlhu-u-ma-waehlbar').length) await y.klick(y.alleVon('.rlhu-u-ma-waehlbar')[0].dataset.f); await pause(); }
  await warte(() => y.hat('gehen'));
  await y.klick('gehen');
  assert.match(y.text(), /You left after the teams were set. That costs 30 MMR and ends the evening./);
});

test('a series that has been started in the game can be continued', async () => {
  const x = await mans();
  await x.klick('modus1');
  await x.klick('los');
  await warte(() => x.hat('spielen'));
  const fx = x.s.fixtures.find((f) => f.rlhu === 'm1');
  await x.klick('spielen');
  assert.equal(x.s.pendingMatch, fx.id);
  assert.match(x.text(), /The round is running in Rocket League/);
  assert.equal(x.hat('gehen'), false);
  x.engine.applyUserResult(x.s, fx, { wir: true }, x.rand);
  x.s.pendingMatch = null;
  await x.neu();
  assert.match(x.text(), /Continue/);
  assert.equal(x.w.compOf(fx).name, '2 Mans');
  assert.equal(x.w.compOf({ id: 1 }).name, 'Hub');
});

test('closed days say why, and when it goes on', async () => {
  const x = await mans();
  x.s.currentDate = '2028-03-05';
  await x.neu();
  for (const text of ['Closed: RLCS 1v1 Open', 'While RLCS 1v1 Open is running, the Mans are closed for everybody.', 'Open again from']) assert.ok(x.text().includes(text), text);
  x.s.currentDate = '2028-02-24';
  x.s.rlhu.plan.push({ id: 7, art: 'scrim', st: 'accepted', gegner: 13, tag: '2028-02-24', bo: 5, meinClub: MEIN });
  await x.neu();
  assert.match(x.text(), /Scrim against Dachse/);
  x.s.rlhu.plan = [];
  x.s.rlhu.camp = { montag: '2028-02-21', ort: 1, preis: 1 };
  await x.neu();
  assert.match(x.text(), /You are away with your team this week\./);
  assert.deepEqual(x.fehler, []);
});

test('the page about the last month stays until it has been read', async () => {
  const x = await mans();
  Object.assign(x.m.tab[ICH][0], [2500, 9, 1, 10]);
  x.s.currentDate = '2028-03-01';
  x.engine.nextUserSeries(x.s, x.rand);
  await x.neu();
  for (const text of ['February is over', 'Place 1', 'Prize money: $2,000', 'MMR 2500, now 2125', 'Not in the ranking']) assert.ok(x.text().includes(text), text);
  await x.klick('monat');
  assert.match(x.text(), /Join the queue/);
});

test('an evening with Mans is in the calendar of the scrims', async () => {
  const x = await mans();
  x.m.tage.push('2028-02-23');
  await x.neu();
  await x.klick('Scrims');
  assert.equal(x.alleVon('.rlhu-u-ei').filter((e) => e.textContent === 'Mans').length, 1);
  assert.match(x.text(), /2 free/);
});

// [[day, mark, mark …], …] of the card "Advance", and what the mark of a day says in full
const leiste = (x) => [...x.w.advanceCardHtml().matchAll(/adv-num">(\d+)<\/div>(?:<div class="rlhu-u-kal-tage">(.*?)<\/div>)?/g)].map(([, tag, marken = '']) => [+tag, ...[...marken.matchAll(/>([^<]+)</g)].map((m) => m[1])]);
const marke = (x, tag) => (/title="([^"]*)">([^<]*)</.exec(x.w.dayMarksHtml(tag)) || []).slice(1);

test("2, 4 and 6 Mans are in all calendars of the hub, with their names and results, and stay there", async () => {
  const x = await mans(), heute = x.s.currentDate, tag = +heute.slice(8);
  assert.deepEqual(marke(x, heute), []);
  x.m.tab[ICH][2][0] = 2000;
  await x.neu();
  await x.klick('los');
  await warte(() => x.text().includes('You are captain, your turn'));
  await x.klick(x.alleVon('.rlhu-u-ma-waehlbar')[0].dataset.f);
  await warte(() => x.hat('sim'));
  assert.deepEqual(marke(x, heute), ['6 Mans', '6 Mans'], 'the round is waiting');
  for (const name of ['calBigGridHtml', 'calendarCardHtml']) assert.ok(!x.w[name]().includes(heute), 'the club of the other captain has nothing to do with it');
  await x.klick('sim');
  const { wir, sie } = x.m.letzte[0];
  assert.deepEqual(marke(x, heute), [`6 Mans ${wir}:${sie}`, '6 Mans']);
  assert.deepEqual(leiste(x)[0], [tag, '6 Mans']);
  x.m.letzte.unshift({ n: 2, tag: heute, wir: 0, sie: 2, gegen: [], d: -9 }, { n: 1, tag: heute, wir: 2, sie: 1, gegen: [], d: 9 });
  await x.neu();
  assert.deepEqual(marke(x, heute), [`6 Mans ${wir}:${sie}, 2 Mans 2:1, 4 Mans 0:2`, 'Mans']);
  assert.deepEqual(leiste(x)[0], [tag, '2, 4, 6 Mans']);
  x.w.nichts = true;
  assert.equal(x.w.dayPanelHtml(heute), `<div class="cb-when">6 Mans ${wir}:${sie}, 2 Mans 2:1, 4 Mans 0:2</div>`);
  x.weiter(); x.weiter();
  x.m.tage.unshift('2028-02-20');
  await x.neu();
  assert.equal(marke(x, heute)[1], 'Mans', 'two days later');
  assert.deepEqual(marke(x, '2028-02-20'), ['Mans', 'Mans'], 'from before the results were kept');
  await x.klick('Scrims');
  assert.equal(x.alleVon('.rlhu-u-ei').filter((e) => e.textContent.startsWith('2, 4, 6 Mans')).length, 1, 'in the training plan too');
  assert.deepEqual(x.fehler, []);
});

test('scrims and showmatches are in all calendars, before and after', async () => {
  const x = await mans(), heute = x.s.currentDate, [a, b, c, d] = [-1, 1, 2, 3].map((n) => R.plusTage(heute, n)), gegner = R.scrimClubs(x.s)[0], er = R.kader(x.s, gegner)[0], name = R.club(x.s, gegner).name;
  x.s.rlhu.plan.push({ id: 901, art: 'show', st: 'played', tag: a, gegner: [er.id], bo: 5, ergebnis: { wir: 3, sie: 1 } }, { id: 902, art: 'scrim', st: 'accepted', tag: b, gegner, bo: 3 }, { id: 903, art: 'scrim', st: 'waiting', tag: c, gegner, bo: 3 }, { id: 904, art: 'scrim', st: 'cancelled', tag: d, gegner, bo: 3 });
  x.s.fixtures.push({ id: 9999, rlhu: 902, stage: 'scrim', date: b, homeId: x.s.userTeamId, awayId: gegner, games: [] });
  await x.neu();
  assert.deepEqual(marke(x, a), [`Showmatch against ${er.name}, 3:1`, 'Show']);
  assert.deepEqual(marke(x, b), [`Scrim against ${name}`, 'Scrim']);
  assert.deepEqual([marke(x, c), marke(x, d)], [[], []], 'nothing that is not certain');
  assert.deepEqual(x.w.calBigGridHtml().split(',').filter((z) => [a, b].includes(z.slice(0, 10))), [`${a}:${gegner}:true`, `${b}:${gegner}:false`], 'the crest once, also after the hub has cleared the match away');
  assert.deepEqual(leiste(x).slice(0, 2).map((z) => z.slice(1)), [[], ['Scrim']]);
  // A bootcamp in the same week
  x.s.rlhu.camp = { montag: R.montag(b), ort: 1, preis: 0 };
  await x.neu();
  assert.deepEqual(leiste(x)[1].slice(1), ['Scrim', 'Bootcamp']);
  assert.deepEqual(marke(x, b), [`Scrim against ${name} · Bootcamp`, 'Scrim +1']);
  assert.deepEqual(x.fehler, []);
});

test('in Arabic the names of the modes keep their order', async () => {
  const x = await mans({ sprache: 'ar' });
  assert.ok(x.text().includes('\u20666 Mans\u2069'));
  assert.deepEqual(x.fehler, []);
});

test('without a club the page says so and asks for nothing', async () => {
  const x = await reiter();
  x.s.userTeamId = -1;
  await x.neu();
  await x.klick('Mans');
  assert.match(x.text(), /You have no club at the moment\./);
  assert.deepEqual(x.aktionen, []);
});

test('the calendar shows the rest of a week without free evenings as taken, and a free agent has no club', async () => {
  const x = await mans(), grau = () => x.alleVon('.rlhu-u-ma-abend').length, vorher = grau();
  const montag = R.plusTage(R.montag(x.s.currentDate), 7);
  x.s.rlhu.plan.push(...[0, 1, 2].map((i) => ({ id: 900 + i, art: 'scrim', st: 'accepted', tag: R.plusTage(montag, i), gegner: MEIN, kosten: 1 })));
  await x.neu();
  assert.equal(R.planbar(x.s, x.s.rlhu, R.plusTage(montag, 4), 1, null, 0), 'evenings');
  const offen = [0, 1, 2, 3, 4, 5, 6].filter((i) => !R.sperre(x.s, R.plusTage(montag, i))).length;
  assert.ok(offen > 3);
  assert.equal(grau(), vorher + offen);
  x.s.userTeamId = -1;
  await x.neu();
  assert.match(x.text(), /You have no club at the moment\./);
  assert.doesNotMatch(x.text(), /You are away that day/);
});

test('the chance comes from the strength of both teams, the steps from the MMR', async () => {
  const x = await mans();
  await x.klick('modus1');
  await x.klick('los');
  await warte(() => !!x.m.offen);
  const zeig = async (rating) => { Object.assign(x.s.players.find((p) => p.id === ICH), { rating, form: 0 }); await x.neu(); return Number(/Chance to win (\d+)/.exec(x.text())[1]); };
  assert.ok(await zeig(99) > 80);
  assert.ok(await zeig(40) < 20);
});

test('the second click of a double click picks nobody', async () => {
  const x = await mans();
  x.m.tab[ICH][2][0] = 2000;
  await x.neu();
  await x.klick('los');
  await warte(() => x.text().includes('You are captain, your turn'));
  for (const f of x.alleVon('.rlhu-u-ma-waehlbar')[0].hoert.click) f({ detail: 2 });
  await pause();
  assert.equal(x.alleVon('.rlhu-u-ma-waehlbar').length, 4);
});

test('a screen reader hears the queue, whose turn it is, the teams and the result', async () => {
  const x = await mans();
  x.m.tab[ICH][2][0] = 2000;
  await x.neu();
  assert.equal(x.ansage(), '', 'nothing by itself when the page is opened');
  await x.klick('los');
  await warte(() => x.alleVon('.rlhu-u-ma-waehlbar').length > 0);
  await x.klick(x.alleVon('.rlhu-u-ma-waehlbar')[0].dataset.f);
  await warte(() => !!x.m.offen);
  await pause();
  const muster = [/^6 of 6 are here$/, /^You are captain, your turn Pick one player\.$/, / is picking$/, /^The teams are set\. Team Blue: Ich, .+\. Team Orange: .+\.$/];
  assert.equal(x.gehoert.length, muster.length, x.gehoert.join(' | '));
  muster.forEach((m, i) => assert.match(x.gehoert[i], m));
  await x.klick('sim');
  assert.equal(x.ansage(), '6 Mans: Won 2:0');
  await x.neu();
  assert.equal(x.gehoert.length, muster.length + 1, 'drawing again says nothing new');
  await x.klick('Scrims');
  assert.equal(x.ansage(), '', 'quiet again on another page');
});
