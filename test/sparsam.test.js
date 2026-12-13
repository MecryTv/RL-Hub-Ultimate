'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { merken, waechter, HINTERGRUND, NACHFASSEN, RUHE } = require('../addon/sparsam.js');

// Like the hub: the value of a squad comes from the followers of its players.
function hubEngine() {
  const z = { rufe: 0 };
  const kader = (s, team, ohne) => team.playerIds.filter((id) => id !== ohne).map((id) => s.players.find((p) => p.id === id)).filter((p) => p && !p.retired);
  const engine = {
    sponsorIncome: (s, team) => { z.rufe++; return kader(s, team).reduce((n, p) => n + p.followers, 0) + (team.id === s.userTeamId ? s.creators.length : 0); },
    squadPull: (s, team, ohne) => { z.rufe++; const k = kader(s, team, ohne); return { discount: k.length, star: k.sort((a, b) => b.followers - a.followers)[0] || null }; },
  };
  merken(engine);
  return { engine, z };
}
const karriere = () => ({ economy: 'real', userTeamId: 9, creators: [], players: [1, 2, 3, 4].map((id) => ({ id, followers: id * 100, retired: false })) });

test('values are kept until something they depend on changes', () => {
  const { engine, z } = hubEngine(), s = karriere(), team = { id: 5, playerIds: [1, 2, 3] };
  assert.deepEqual([engine.sponsorIncome(s, team), engine.sponsorIncome(s, { ...team }), z.rufe], [600, 600, 1]);
  assert.equal(engine.sponsorIncome(s, { id: 5, playerIds: [1, 2] }), 300, 'another squad');
  s.players[0].followers = 50000;
  assert.equal(engine.sponsorIncome(s, team), 50500, 'more followers on the same day');
  s.players[2].retired = true;
  assert.equal(engine.sponsorIncome(s, team), 50200, 'a player retires');
  s.players = [{ id: 7, followers: 1 }, ...s.players.slice(1), { id: 1, followers: 8 }];
  assert.equal(engine.sponsorIncome(s, team), 208, 'the list of players has been rebuilt');
  assert.equal(engine.sponsorIncome(s, { id: 5, playerIds: [2, 999] }), 200, 'unknown player');
  assert.equal(engine.sponsorIncome(s, { id: 9, playerIds: [2] }), 200);
  s.creators.push({});
  assert.equal(engine.sponsorIncome(s, { id: 9, playerIds: [2] }), 201, 'the own club is always worked out again');
  assert.throws(() => merken({ sponsorIncome() {} }), /squadPull/);
});

test('careers do not share values, and nobody can change a kept one', () => {
  const { engine } = hubEngine(), a = karriere(), b = karriere(), team = { id: 5, playerIds: [1, 2, 3] };
  engine.squadPull(a, team, -1).discount = 99;
  assert.equal(engine.squadPull(a, team, -1).discount, 3);
  assert.equal(engine.squadPull(a, team, 3).discount, 2);
  assert.equal(engine.squadPull(a, team, -1).star, a.players[2]);
  assert.equal(engine.squadPull(b, team, -1).star, b.players[2]);
});

// A clock that is moved by hand.
function handuhr() {
  let jetzt = 0, nr = 0;
  const plan = new Map();
  const stellen = (f, ms, immer) => { plan.set(++nr, { f, um: jetzt + ms, immer: immer && ms }); return nr; };
  return {
    setTimeout: (f, ms) => stellen(f, ms), setInterval: (f, ms) => stellen(f, ms, true), clearTimeout: (id) => plan.delete(id), clearInterval: (id) => plan.delete(id),
    vor(ms) {
      const ziel = jetzt + ms;
      for (;;) {
        const [id, p] = [...plan].filter(([, x]) => x.um <= ziel).sort((a, b) => a[1].um - b[1].um)[0] || [];
        if (!p) break;
        jetzt = p.um;
        if (p.immer) p.um += p.immer; else plan.delete(id);
        p.f();
      }
      jetzt = ziel;
    },
  };
}
function aufbau(mehr = {}) {
  const fenster = new EventEmitter(), uhr = handuhr(), rufe = [], logs = [];
  const w = waechter({ fenster, uhr, pids: () => [1, 2], zurueck: (an) => rufe.push(an ? 'runter' : 'hoch'), aufraeumen: () => rufe.push('putzen'), log: (m) => logs.push(m), ...mehr });
  return { fenster, uhr, rufe, logs, w };
}

test('winds down in the background and back up when the hub returns', () => {
  const { fenster, uhr, rufe } = aufbau();
  fenster.emit('blur');
  uhr.vor(HINTERGRUND - 1);
  assert.deepEqual(rufe, []);
  fenster.emit('minimize');
  uhr.vor(1);
  assert.deepEqual(rufe, ['putzen', 'runter']);
  uhr.vor(NACHFASSEN);
  assert.deepEqual(rufe.slice(2), ['putzen', 'runter']);
  fenster.emit('focus');
  fenster.emit('restore');
  uhr.vor(NACHFASSEN * 3);
  assert.deepEqual(rufe.slice(4), ['hoch']);
});

test('a short look at another window changes nothing', () => {
  const { fenster, uhr, rufe } = aufbau();
  fenster.emit('blur');
  uhr.vor(5000);
  fenster.emit('focus');
  uhr.vor(NACHFASSEN);
  assert.deepEqual(rufe, []);
});

test('tidies up once after a burst of clicks', () => {
  const { uhr, rufe, w } = aufbau();
  for (let i = 0; i < 5; i++) { w.aktiv(); uhr.vor(RUHE - 1); }
  assert.deepEqual(rufe, []);
  uhr.vor(1);
  uhr.vor(RUHE * 5);
  assert.deepEqual(rufe, ['putzen']);
});

test('errors are logged and do not stop the rest', () => {
  const { fenster, uhr, rufe, logs } = aufbau({ aufraeumen: () => { throw new Error('no gc'); } });
  fenster.emit('blur');
  uhr.vor(HINTERGRUND);
  assert.deepEqual(rufe, ['runter']);
  assert.match(logs[0], /no gc/);
});
