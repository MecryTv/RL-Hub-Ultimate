'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../addon/wiki.js');
const { karriere, archiv, ICH } = require('./wiki-stand.js');

const index = (aendern = () => {}) => { const c = karriere(), a = archiv(); aendern(c, a); return W.sammle(c, [W.saison(a)]); };

// ---- The index ----
test('matches are in order, only played ones of real competitions, with the sum of all games per player', () => {
  const ix = index();
  assert.deepEqual([...ix.partien.keys()], [1, 2, 3, 4, 5, 7, 6], 'no scrims, no kickoff mode, nothing that is still to be played');
  const p = ix.partien.get(2);
  assert.deepEqual([p.heim, p.gast, p.hs, p.gs, p.bo, p.tag, p.turnier, p.mvp], [11, 10, 0, 2, 3, '2026-11-16', '1-100', 1]);
  assert.deepEqual(p.spiele, [[2, 4, false], [1, 2, true]]);
  assert.deepEqual(p.zeilen.find((z) => z.id === ICH), { id: ICH, seite: 1, tore: 5, vorlagen: 2, paraden: 0, schuesse: 9, punkte: 500 });
});

test('every tournament appears once, with its season and region', () => {
  const ix = index();
  assert.deepEqual([...ix.turniere.values()].map((t) => [t.key, t.voll, t.jahr]), [
    ['1-100', 'Open 1 EU', '2026'], ['1-103', 'Boston Major', '2027'], ['1-d110', 'RLCS 1v1 Open EU', '2027'], ['1-r120', 'Open 1 SAM', '2026'],
    ['2-200', 'Open 1 SAM', '2027'], ['2-201', 'Lyon Major', '2028'], ['2-202', 'Open 2 SAM', '2028'], ['2-d210', 'RLCS 1v1 Open SAM', '2028'], ['2-d211', 'RLCS 1v1 Open EU', '2027'], ['2-r220', 'Open 1 EU', '2027'],
  ]);
  assert.deepEqual(ix.turniere.get('1-100').plaetze[0], { seite: 10, platz: 1, punkte: 10, preis: 2000 });
  // After a move both lists can hold the same tournament. A region that was skipped was never played.
  const doppelt = index((c) => { c.events[0].regionId = 'eu'; c.regionEvents.sam.push({ ...c.regionEvents.eu[0], id: 221, skipped: true }); });
  assert.deepEqual([...doppelt.turniere.values()].filter((t) => t.saison === 2 && t.name === 'Open 1').map((t) => t.key), ['2-200']);
});

test('the running season wins, and the archive adds what is gone', () => {
  const ix = index();
  assert.equal(ix.clubs.get(11).name, 'Biber');
  assert.equal(ix.clubs.get(14).name, 'Eber');
  assert.equal(ix.spieler.get(7).name, 'Weg');
  assert.equal(ix.spieler.get(7).club, undefined, 'nobody knows where he is now');
  assert.equal(ix.spieler.get(3).club, null, 'without a club');
  assert.deepEqual([ix.spieler.get(1).werte[1].games, ix.spieler.get(1).werte[2].games, ix.spieler.get(1).alter], [1, 5, 21]);
  assert.deepEqual(ix.clubs.get(12).kader, [1, 6]);
  assert.deepEqual(ix.clubs.get(14).kader, []);
});

test('sides of 1v1 and nations never become clubs', () => {
  const ix = index();
  assert.deepEqual([...ix.clubs.keys()].sort(), [10, 11, 12, 13, 14]);
  assert.deepEqual(ix.seiten.get(95001), { name: 'Zoé', spieler: [2] });
  const wm = ix.partien.get(7);
  assert.deepEqual([wm.turnier, wm.pokal, wm.heim], [null, 'World Cup 2027', 'n90000']);
  assert.deepEqual(ix.seiten.get('n90000'), { name: 'France', nation: 'France', spieler: [] });
  const ohne = ix.turniere.get('2-d211').plaetze[0];
  assert.deepEqual(ix.seiten.get(ohne.seite), { name: 'Zoé', spieler: [2] }, 'the hub gives these sides no id');
});

test('works without an archive and on the first day of a career', () => {
  const c = karriere();
  assert.equal(W.sammle(c).turniere.has('1-100'), false);
  const leer = W.sammle({ season: 1, currentDate: '2026-10-01', userPlayerId: 1, players: [{ id: 1, name: 'Ich', teamId: -1 }], teams: [], fixtures: [], events: [] });
  assert.deepEqual([leer.spieler.size, leer.partien.size, leer.turniere.size], [1, 0, 0]);
});

test('reads only', () => {
  const c = karriere(), a = archiv(), vorher = JSON.stringify([c, a]);
  W.sammle(c, [W.saison(a)]);
  assert.equal(JSON.stringify([c, a]), vorher);
});
