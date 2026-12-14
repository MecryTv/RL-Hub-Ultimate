'use strict';
// The page "League" with the real main process behind it.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const L = require('../addon/liga.js')(R);
const { reiter, pause } = require('./reiter.js');
const { ICH, MEIN, spieler: person } = require('./laufend.js');
const { El } = require('./dom.js');

function welt(s) {
  for (let i = 0; i < 58; i++) {
    const id = 100 + i, ids = [1, 2, 3].map((k) => 1000 + i * 10 + k);
    s.teams.push({ id, name: `Club ${id}`, abbrev: 'C', region: ['eu', 'sam'][i % 2], logo: null, colors: [], playerIds: ids });
    for (const p of ids) s.players.push(person(p, `P${p}`, id, 92 - Math.floor(i / 2)));
  }
}
const liga = async ({ tag, ...o } = {}) => {
  const x = await reiter({ ...o, aenderung: (s) => { welt(s); if (tag) { s.currentDate = tag; s.fixtures = []; } } });
  await x.klick('League');
  await pause();
  const l = () => x.s.rlhu.liga, partie = () => x.s.fixtures.find((f) => f.rlhu && f.rlhu === (l().offen || {}).id);
  const bis = async (ziel) => {
    for (let i = 0; i < 400 && x.s.currentDate < ziel; i++) { const r = x.weiter(); if (r.stopped === 'matchday') { const fx = x.s.fixtures.find((f) => f.id === r.fixtureId); if (fx.rlhu) x.engine.simulateFixture(x.s, fx, x.rand); else x.s.fixtures = x.s.fixtures.filter((f) => f !== fx); } }
    await x.neu();
  };
  const hatText = (...texte) => { for (const t of texte) assert.ok(x.text().includes(t), `${t} in ${x.text().slice(0, 900)}`); };
  return Object.assign(x, { l, partie, bis, hatText });
};

test('in the middle of a season the page says that the league is already running', async () => {
  const x = await liga();
  assert.deepEqual(x.aktionen, [], 'nobody has to start it');
  x.hatText('The league is already running', `Matchdays your group has already played: ${x.l().tag}.`, 'Titles of this season', 'Worldwide, 64 clubs', 'Spring 2028', 'ULTIMATE LEAGUE SPRING 2028 CHAMPION');
  await x.klick('neu');
  x.hatText(`Matchday ${x.l().tag + 1}`, 'Chance to win: ', `Results of matchday ${x.l().tag}`, 'Your next matches');
  assert.equal(x.alleVon('.rlhu-u-li-tab').length, 1);
  assert.deepEqual(x.fehler, []);
});

test('groups and bracket of every division', async () => {
  const x = await liga();
  await x.klick('sicht-gruppen');
  assert.equal(x.alleVon('.rlhu-u-li-tab').length, 4);
  assert.match(x.text(), /Relegation/);
  await x.klick('div-1');
  assert.ok(x.text().includes('Division 2'));
  assert.doesNotMatch(x.text(), /Relegation/, 'nobody goes down from the last one');
  await x.klick('sicht-baum');
  x.hatText('These clubs would be in right now', 'Round of 16', 'Final', 'To be drawn');
  assert.equal(x.alleVon('.rlhu-u-li-bm').length, 15);
  assert.equal(x.knopf('div-0').attr['aria-pressed'], 'true', 'back to the own division');
  assert.deepEqual(x.fehler, []);
});

test('the draw is shown club by club, the same every time', async () => {
  const x = await liga({ tag: '2028-01-01' });
  x.hatText('Draw of the groups');
  x.weiter();
  await x.neu();
  await x.klick('zum-los');
  x.hatText('Start the draw', 'Pot 1');
  assert.equal(x.alleVon('.rlhu-u-li-gz').length, 4);
  const gruppen = JSON.stringify(x.l().div);
  await x.klick('ziehen');
  assert.equal(x.l().gesehen.los1, true, 'with reduced motion everything is there at once');
  x.hatText('Your group: ', 'Watch again');
  assert.equal(x.alleVon('.rlhu-u-li-leer').length, 0);
  assert.equal(JSON.stringify(x.l().div), gruppen);
  await x.klick('fertig');
  x.hatText('Matchday 1');
  assert.deepEqual(x.fehler, []);
});

test('a running draw can be skipped, and stops when the page is left', async () => {
  const x = await liga({ tag: '2028-01-01', ruhig: false });
  x.weiter();
  await x.neu();
  await x.klick('zum-los');
  await x.klick('ziehen');
  assert.equal(x.alleVon('.rlhu-u-li-leer').length, 31);
  await x.klick('Scrims');
  await new Promise((f) => setTimeout(f, 400));
  await x.klick('League');
  assert.equal(x.alleVon('.rlhu-u-li-leer').length, 32, 'from the beginning');
  await x.klick('ziehen');
  await x.klick('ueberspringen');
  assert.equal(x.alleVon('.rlhu-u-li-leer').length, 0);
});

test('a matchday: the match, its result, and on', async () => {
  const x = await liga();
  await x.klick('neu');
  const tag = x.l().termine.tage[x.l().tag], n = x.l().tag + 1;
  for (let i = 0; i < 60 && x.s.currentDate < tag; i++) x.weiter();
  await x.neu();
  x.hatText(`Matchday ${n} today`, 'Also today', 'Best of 5', 'Start in game');
  assert.equal(x.w.compOf(x.partie()).name, 'Ultimate League');
  await x.klick('sim');
  x.hatText('Won', '+3 points', 'You: goals 3, assists 0, saves 0', `Results of matchday ${n}`);
  await x.klick('weiter');
  x.hatText('Draw of the bracket');
  await x.klick('Scrims');
  assert.ok(x.alleVon('.rlhu-u-ei').some((e) => e.textContent === 'League'));
  assert.deepEqual(x.fehler, []);
});

test('the second draw, the tree, and the end of the season', async () => {
  const x = await liga({ tag: '2028-01-01' });
  await x.bis(x.l().termine.los2);
  await x.klick('zum-los');
  await x.klick('ziehen');
  x.hatText('Your opponent: ');
  await x.klick('fertig');
  x.hatText('Round of 16', 'Chance to win');
  await x.bis('2028-09-10');
  x.hatText('You are champions', 'Your titles are in your profile now.', 'Season over', 'Yours');
  assert.equal(x.l().titel.filter((t) => t.k === 'meister').length, 1);
  await x.klick('zum-baum');
  x.hatText('Champion', R.club(x.s, MEIN).name);
  assert.equal(x.alleVon('.rlhu-u-li-o').length, 0);
  assert.deepEqual(x.fehler, []);
});

test('out of the tree: the league goes on without me', async () => {
  const x = await liga({ tag: '2028-01-01' });
  await x.bis(x.l().termine.los2);
  x.tu({ art: 'liga-gesehen', was: 'los2' });
  for (let i = 0; i < 60 && !x.partie(); i++) x.weiter();
  const fx = x.partie();
  while (!fx.played) x.engine.applyUserResult(x.s, fx, { wir: false }, x.rand);
  await x.neu();
  x.hatText('Out in: Round of 16', 'The bracket goes on without you.');
  await x.klick('weiter');
  x.hatText('Quarterfinal', 'Not possible anymore');
  await x.bis('2028-09-10');
  x.hatText('Out in: Round of 16', 'Won by ');
  assert.ok(L.koPartie(x.l().div[L.divisionVon(x.l(), MEIN)], MEIN, 0));
});

test('the page before and after: when the next league begins, and a league that was over before the first visit', async () => {
  const x = await liga({ tag: '2028-05-01' });
  x.hatText('This league is already over', 'The next league begins in October.');
  assert.doesNotMatch(x.text(), /Out in|You are champions|already running/);
  await x.klick('zum-baum');
  assert.equal(x.alleVon('.rlhu-u-li-o').length, 0);
  const y = await liga({ tag: '2027-12-01' });
  y.hatText('Fall 2027', 'ULTIMATE LEAGUE FALL 2027 CHAMPION');
  await y.bis('2027-12-28');
  y.hatText('Season over', 'The next league begins on Sun, January 2.');
  await y.bis('2028-01-01');
  y.hatText('Spring 2028', 'Draw of the groups');
  assert.deepEqual([...x.fehler, ...y.fehler], []);
});

test("the hub's calendar shows my league matches before they are matches of the hub", async () => {
  const x = await liga({ tag: '2028-01-01' }), k = () => x.w.S.career.fixtures, zeig = (f, ...a) => x.w[f](...a);
  assert.match(zeig('dayMarksHtml', '2028-01-02'), /title="Ultimate League, Draw of the groups">League</);
  assert.match(zeig('dayMarksHtml', '2028-01-05'), /Matchday 1"/, 'without an opponent before the draw');
  assert.equal(zeig('dayMarksHtml', '2028-01-06'), 'MARKS');
  // The card "Advance" on the start page: five days from today, 1 January
  assert.deepEqual([...zeig('advanceCardHtml').matchAll(/adv-num">(\d+)<\/div>(?:<div class="rlhu-u-kal-tage"><span title="([^"]*)">([^<]*)<)?/g)].map((m) => [m[1], m[3]]), [['1', undefined], ['2', 'Draw of the groups'], ['3', undefined], ['4', undefined], ['5', 'Matchday 1']]);
  assert.equal(zeig('calBigGridHtml'), '', 'no club before the draw');
  x.weiter();
  await x.neu();
  const { tage, ko } = x.l().termine, d = x.l().div[L.divisionVon(x.l(), MEIN)], gegner = tage.map((_, i) => L.gegnerAm(d, MEIN, i)), vorher = k().length;
  assert.equal(zeig('calBigGridHtml'), tage.map((tag, i) => `${tag}:${gegner[i]}:false`).join());
  assert.equal(zeig('calendarCardHtml'), zeig('calBigGridHtml'));
  assert.equal(k().length, vorher, 'only while the calendar is drawn');
  assert.match(zeig('dayPanelHtml', tage[2]), new RegExp(`<div class="cb-when">HUB</div><div class="cb-when">Ultimate League, Matchday 3 against ${R.club(x.s, gegner[2]).name}</div>`));
  assert.match(zeig('dayMarksHtml', ko[3]), /Final"/);
  assert.match(zeig('advanceCardHtml'), new RegExp(`^ADV ${tage[0]}:${gegner[0]}:false`), 'with the club I play');
  x.w.nichts = true;
  assert.equal(zeig('dayPanelHtml', ko[3]), '<div class="cb-when">Ultimate League, Final</div>', 'instead of "nothing scheduled"');
  x.w.nichts = false;
  Object.assign(x.s.rlhu, { camp: { montag: '2028-01-10', ort: 1, preis: 0 } });
  await x.neu();
  assert.match(zeig('dayMarksHtml', '2028-01-11'), /title="Bootcamp">Camp</);
  x.s.rlhu.camp = null;
  await x.neu();
  for (let i = 0; i < 60 && !x.partie(); i++) x.weiter();
  await x.neu();
  assert.equal(zeig('calBigGridHtml').split(',').filter((z) => z.startsWith(tage[0])).length, 1, 'today there is the real match');
  x.engine.simulateFixture(x.s, x.partie(), x.rand);
  x.weiter();
  await x.neu();
  assert.ok(zeig('calBigGridHtml').startsWith(`${tage[0]}:${gegner[0]}:true,`), 'the hub has cleared the match away, the calendar still knows it');
  assert.match(zeig('dayMarksHtml', tage[0]), /, 3:0"/);
  assert.deepEqual(x.fehler, []);
});

test('no league, no club, another language', async () => {
  const x = await reiter();
  await x.klick('League');
  await pause();
  assert.match(x.text(), /There is no league this season/);
  const y = await reiter();
  y.s.userTeamId = -1;
  await y.neu();
  await y.klick('League');
  assert.match(y.text(), /You have no club at the moment\./);
  assert.deepEqual(y.aktionen, []);
  const z = await reiter({ sprache: 'ar', aenderung: welt });
  await z.klick('الدوري');
  await pause();
  assert.ok(z.text().includes('Ultimate League'));
  assert.deepEqual([...x.fehler, ...y.fehler, ...z.fehler], []);
  assert.ok(z.s.rlhu.liga.st[ICH]);
});

test('strength and chance are those of my real line-up, with me in it', async () => {
  const x = await liga({ tag: '2028-01-01' });
  x.tu({ art: 'liga-gesehen', was: 'los1' });
  for (let i = 0; i < 60 && !x.partie(); i++) x.weiter();
  const zeig = async (rating) => { Object.assign(x.s.players.find((p) => p.id === ICH), { rating, form: 0 }); await x.neu(); return [Number(/Strength (\d+)/.exec(x.text())[1]), Number(/Chance to win: (\d+)/.exec(x.text())[1])]; };
  const drei = x.partie().lineups[MEIN], mittel = () => Math.round(drei.map((id) => x.s.players.find((p) => p.id === id)).reduce((n, p) => n + p.rating + (p.form || 0), 0) / 3);
  assert.ok(drei.includes(ICH));
  const schwach = await zeig(45);
  assert.equal(schwach[0], mittel());
  const stark = await zeig(95);
  assert.equal(stark[0], mittel());
  assert.ok(stark[1] > schwach[1], `${stark} ${schwach}`);
});

test('after the final there is no next round and no bracket that goes on', async () => {
  for (const [wir, sie, text] of [[4, 1, 'You are champions'], [1, 4, 'You lost the final']]) {
    const x = await liga({ tag: '2028-01-01' });
    await x.bis(x.l().termine.ko[2]);
    Object.assign(x.l(), { offen: null, ergebnis: { art: 'ko', n: 3, gegner: 101, wir, sie, punkte: null, ich: null, mvp: null, div: 0 } });
    x.s.fixtures = x.s.fixtures.filter((f) => !f.rlhu || f.played);
    await x.neu();
    x.hatText(text, 'Go on');
    assert.doesNotMatch(x.text(), /Into the next round|goes on without you|Out in/);
    assert.deepEqual(x.fehler, []);
  }
});

test('a click while the hub still answers something else does not close the page for the day', async () => {
  for (const [name, art] of [['Mans', 'mans']]) {
    const x = await reiter({ aenderung: welt }), { setDayNote } = x.w.hub;
    let frei;
    x.w.hub.setDayNote = (a) => new Promise((f) => { frei = () => f({ ok: false, error: 'late' }); });
    x.knopf('Ask for a scrim').klick();
    x.knopf(name).klick();
    x.w.hub.setDayNote = setDayNote;
    assert.doesNotMatch(x.text(), /could not be shown/);
    frei();
    await pause();
    await pause();
    assert.deepEqual(x.aktionen.map((a) => a.art), [art]);
    assert.ok(x.s.rlhu[art]);
    assert.doesNotMatch(x.text(), /could not be shown|Getting everything ready/);
  }
});

test('a club that joined too late for a division says so, without titles of a division 0', async () => {
  const x = await liga();
  for (const d of x.l().div) d.c = d.c.filter((id) => id !== MEIN);
  await x.neu();
  x.hatText('Your club is not in the league this season.', 'It joins with the next draw.');
  assert.doesNotMatch(x.text(), /DIVISION 0|You have no club/);
  x.s.userTeamId = -1;
  await x.neu();
  x.hatText('You have no club at the moment.');
  assert.doesNotMatch(x.text(), /DIVISION 0|Titles of this season/);
  await x.klick('sicht-gruppen');
  x.hatText('Group A');
  await x.klick('sicht-los');
  assert.deepEqual(x.fehler, []);
});

test('the head of the tab does not announce a match that is not mine', async () => {
  const x = await liga({ tag: '2028-01-01' });
  await x.bis(x.l().termine.los2);
  x.tu({ art: 'liga-gesehen', was: 'los2' });
  const paar = L.koPartie(x.l().div[0], MEIN, 0);
  paar[paar.indexOf(MEIN)] = x.l().div[1].c[0];
  await x.neu();
  assert.doesNotMatch(x.alleVon('.rlhu-u-lage')[0].textContent, /Next/);
  assert.match(x.alleVon('.rlhu-u-lage')[0].textContent, /Final/);
});

test('a second click of a double click does not skip the draw', async () => {
  const x = await liga({ tag: '2028-01-01', ruhig: false });
  x.weiter();
  await x.neu();
  await x.klick('zum-los');
  await x.klick('ziehen');
  for (const f of x.knopf('ueberspringen').hoert.click) f({ detail: 2 });
  await pause();
  assert.ok(x.hat('ueberspringen'));
  assert.equal(x.l().gesehen.los1, false);
  await x.klick('ueberspringen');
  assert.equal(x.l().gesehen.los1, true);
});

test('leading a statistic that brings no title any more is not a title', async () => {
  const x = await liga();
  Object.assign(x.l(), { verpasst: true, neu: false, tag: L.SPIELTAGE });
  for (const z of Object.values(x.l().st)) z.fill(0);
  x.l().st[ICH] = x.l().st[ICH].map(() => 99);
  await x.neu();
  assert.doesNotMatch(x.text(), /Won by Ich|You lead/);
  x.hatText('Not possible anymore');
});

test('the note about the running league counts only the matchdays before me, and goes with my first one', async () => {
  const x = await liga(), vorher = x.l().tag;
  x.hatText(`Matchdays your group has already played: ${vorher}.`);
  await x.bis(R.plusTage(x.l().termine.tage[vorher], 1));
  assert.ok(x.l().tag > vorher);
  assert.doesNotMatch(x.text(), /The league is already running/);
});

test('with the keyboard the focus goes on to the next button', async () => {
  const x = await liga({ tag: '2028-01-01' });
  x.weiter();
  await x.neu();
  await x.klick('zum-los');
  assert.equal(El.fokus.dataset.f, 'ziehen');
  await x.klick('ziehen');
  assert.equal(El.fokus.dataset.f, 'fertig');
});

test('a page that fails leaves the other pages reachable', async () => {
  const x = await liga();
  x.l().div[0].tab = null;
  await x.neu();
  assert.match(x.text(), /could not be shown/);
  await x.klick('Scrims');
  assert.match(x.text(), /Ask for a scrim/);
});

test('a screen reader hears my place in the draw and the result of my match', async () => {
  const x = await liga({ tag: '2028-01-01' });
  x.weiter();
  await x.neu();
  await x.klick('zum-los');
  assert.equal(x.ansage(), '');
  await x.klick('ziehen');
  assert.match(x.ansage(), /^Your group: [ABCD]$/);
  await x.klick('fertig');
  for (let i = 0; i < 60 && !x.partie(); i++) x.weiter();
  await x.neu();
  await x.klick('sim');
  assert.match(x.ansage(), /Matchday 1: Won 3:0/);
  assert.deepEqual(x.fehler, []);
});
