'use strict';
// Showmatches in the hub's window: names of the players, best of 3, calling off.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const { reiter, pause } = require('./reiter.js');
const { sicher, spieler } = require('./umgebung.js');
const { ICH, MEIN } = require('./laufend.js');

const bereit = async ({ ids = [31], partner = null, ...o } = {}) => {
  const x = await reiter({ ...o, aenderung: (s) => { s.fixtures = []; } });
  const e = sicher(x, { art: 'show', ids, partner, tag: '2028-02-27', bo: 3 });
  while (e.st === 'waiting') x.weiter();
  await x.neu();
  await x.klick('Showmatches');
  return { ...x, e, fx: () => x.s.fixtures.find((f) => f.rlhu === e.id) };
};

test('the hub shows the players of a showmatch, everywhere else the clubs', async () => {
  const x = await bereit({ ids: [30, 31], partner: 6 }), { w } = x, fx = x.fx(), gegner = (f) => w.teamById(f.homeId === w.sideOf(f) ? f.awayId : f.homeId), rlcs = { id: 1, eventId: 204, homeId: MEIN, awayId: 10 };
  assert.equal(gegner(fx).name, 'A1 & A2');
  assert.equal(gegner(fx).id, 10);
  assert.equal(gegner(rlcs).name, 'Adler', 'the same club in the RLCS');
  assert.equal(w.teamById(10).name, 'Adler');
  assert.equal(w.mySideTeam(fx).name, 'Ich & Sechs');
  assert.equal(gegner(fx).name, 'A1 & A2', 'right after my own side as well');
  assert.equal(w.mySideTeam(rlcs).name, 'Chamäleons');
  w.sideOf(fx);
  assert.equal(w.teamById(13).name, 'Dachse');
  assert.equal(w.teamById(10).name, 'Adler', 'only the next question');
  w.sideOf(fx);
  w.nextUserFixture();
  assert.equal(w.teamById(10).name, 'Adler', 'searching is no question');
  assert.equal(w.teamById(w.simResult(fx).oppId).name, 'A1 & A2');
  assert.equal(w.simResult(rlcs).oppId, 10);
  assert.equal(x.s.teams.find((t) => t.id === 10).name, 'Adler');
  assert.deepEqual(x.fehler, []);
});

test('best of 3 can be chosen and brings less', async () => {
  const x = await reiter({ aenderung: (s) => { s.fixtures = []; } });
  await x.klick('Showmatches');
  await x.klick('Best of 3');
  await x.klick('Ask for a showmatch');
  assert.equal(x.aktionen.at(-1).bo, 3);
  assert.equal(x.s.rlhu.plan.at(-1).bo, 3);
});

test('calling off asks for a reason, shows the price, and can be taken back', async () => {
  const x = await bereit();
  await x.klick('Call off');
  for (const text of ['Why do you call it off?', 'I am ill', 'The tournament comes first', 'Technical problems', 'I do not feel like it']) assert.ok(x.text().includes(text), text);
  assert.equal(x.e.st, 'accepted');
  await x.klick('absage-nein');
  assert.doesNotMatch(x.text(), /Why do you call it off/);
  await x.klick('Call off');
  const vorher = spieler(x.s, ICH).followers, preis = R.absage(x.s, x.s.rlhu, 'krank').ab;
  await x.klick('absage-krank');
  assert.deepEqual(x.aktionen.at(-1), { art: 'weg', id: x.e.id, warum: 'krank' });
  assert.equal(x.e.st, 'cancelled');
  assert.equal(spieler(x.s, ICH).followers, vorher - preis);
  assert.match(x.text(), /Ask for a showmatch/);
  assert.deepEqual([x.fehler, x.meldungen], [[], []]);
});

test('on the day itself it is still possible, after the first game not any more', async () => {
  const x = await bereit();
  while (x.s.currentDate < x.e.tag) x.weiter();
  await x.neu();
  await x.klick('Call off');
  assert.match(x.text(), /Why do you call it off/);
  x.engine.applyUserResult(x.s, x.fx(), { wir: true }, x.rand);
  await x.neu();
  assert.doesNotMatch(x.text(), /Why do you call it off|Call off/);
  await pause();
  assert.deepEqual(x.fehler, []);
});

test('a tournament as a reason needs one within two weeks', async () => {
  const x = await bereit();
  x.s.duels.events = [];
  await x.neu();
  await x.klick('Call off');
  assert.match(x.text(), /Only possible in the two weeks before a tournament/);
  assert.equal(x.knopf('absage-turnier').attr.disabled, '');
});

test('dev app: the test match button is there also when the chosen opponent has a showmatch already', async () => {
  const x = await bereit();
  assert.doesNotMatch(x.text(), /Test match tomorrow/, 'not in the normal app');
  x.w.__rlhuDev = true;
  await x.neu();
  await x.klick('Showmatches');
  assert.match(x.text(), /In your calendar on/);
  assert.match(x.text(), /Test match tomorrow: 1v1, best of 1/);
  assert.deepEqual(x.fehler, []);
});
