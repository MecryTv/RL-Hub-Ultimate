'use strict';
// A career gets our data as soon as it is open, no matter which page is shown. Otherwise a new one would have no league until somebody finds the tab.
const test = require('node:test');
const assert = require('node:assert/strict');
const { reiter, pause } = require('./reiter.js');

test('a new career gets everything ready by itself, also if nobody ever opens a page of ours', async () => {
  const x = await reiter({ offen: 'home', neu: true });
  assert.deepEqual(x.aktionen.map((a) => a.art), ['start']);
  assert.ok(x.s.rlhu.liga, 'the league is there');
  assert.equal(x.gesichert.length, 1, 'after a copy of the career');
  x.w.render(); x.w.render();
  await pause();
  assert.equal(x.aktionen.length, 1, 'once');
  // Another career, this time in the middle of a match: later.
  delete x.s.rlhu;
  x.s.pendingMatch = 5;
  const daten = x.w.hub.getState, S = await daten();
  x.w.S = { ...S, saveId: 'b' };
  x.w.render();
  await pause();
  assert.equal(x.aktionen.length, 1);
  x.s.pendingMatch = null;
  x.w.S = { ...(await daten()), saveId: 'b' };
  x.w.render();
  await pause();
  assert.deepEqual(x.aktionen.map((a) => a.art), ['start', 'start']);
  assert.deepEqual([x.fehler, x.meldungen], [[], []]);
});

test('if getting ready fails, the hub stays quiet and does not try again and again', async () => {
  const x = await reiter({ offen: 'home', neu: true, aenderung: (s, u) => { u.sichern = () => { throw new Error('disk full'); }; } });
  x.w.render(); x.w.render();
  await pause();
  assert.deepEqual([x.aktionen.length, x.s.rlhu, x.meldungen, x.fehler], [1, undefined, [], []]);
});

test('careers as a manager and the time without a career are left alone', async () => {
  const x = await reiter({ offen: 'home', neu: true, aenderung: (s) => { s.mode = 'manager'; } });
  const vorher = x.aktionen.length;
  x.w.isPlayerMode = () => false;
  x.w.S = { ...(await x.w.hub.getState()), saveId: 'c' };
  x.w.render();
  x.w.S = { ok: true, career: null };
  x.w.render();
  await pause();
  assert.equal(x.aktionen.length, vorher);
  assert.deepEqual(x.fehler, []);
});
