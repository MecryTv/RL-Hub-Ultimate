'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { merken, waechter, HINTERGRUND, NACHFASSEN, RUHE } = require('../addon/sparsam.js');

test('values are worked out once per day, squad and player', () => {
  let n = 0;
  const engine = { sponsorIncome: (s, team) => { n++; return team.playerIds.length * s.faktor; }, squadPull: (s, team, id) => { n++; return { discount: id }; } };
  merken(engine);
  const s = { startDate: 'a', userPlayerId: 1, currentDate: '2028-01-01', faktor: 2 }, team = { id: 5, playerIds: [1, 2, 3] };
  assert.deepEqual([engine.sponsorIncome(s, team), engine.sponsorIncome(s, { ...team }), n], [6, 6, 1]);
  assert.equal(engine.sponsorIncome(s, { id: 5, playerIds: [1, 2] }), 4, 'another squad');
  assert.deepEqual([engine.squadPull(s, team, -1).discount, engine.squadPull(s, team, 2).discount, engine.squadPull(s, team, -1).discount], [-1, 2, -1]);
  n = 0;
  s.currentDate = '2028-01-02';
  s.faktor = 3;
  assert.deepEqual([engine.sponsorIncome(s, team), n], [9, 1], 'new day');
  assert.equal(engine.sponsorIncome({ ...s, startDate: 'b', faktor: 4 }, team), 12, 'another career');
  assert.throws(() => merken({ sponsorIncome() {} }), /squadPull/);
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
