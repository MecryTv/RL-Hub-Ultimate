'use strict';
// The page "League" with the real main process behind it.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const L = require('../addon/liga.js')(R);
const { reiter, pause } = require('./reiter.js');
const { ICH, MEIN, spieler: person } = require('./laufend.js');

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
  assert.deepEqual(x.aktionen.map((a) => a.art), ['liga']);
  x.hatText('The league is already running', `Your group has already played ${x.l().tag} matchdays.`, 'Titles of this season', 'Worldwide, 64 clubs', 'Season', 'ULTIMATE LEAGUE 2028 CHAMPION');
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
  const x = await liga({ tag: '2028-01-25' });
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
  const x = await liga({ tag: '2028-01-25', ruhig: false });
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
  x.hatText(`Matchday ${n + 1}`);
  await x.klick('Scrims');
  assert.ok(x.alleVon('.rlhu-u-ei').some((e) => e.textContent === 'League'));
  assert.deepEqual(x.fehler, []);
});

test('the second draw, the tree, and the end of the season', async () => {
  const x = await liga({ tag: '2028-01-25' });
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
  const x = await liga({ tag: '2028-01-25' });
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
