'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const { MARKEN, VORTEIL } = require('../addon/marken.js');
const P = require('../addon/partner.js')(R, MARKEN);
const { laufend, ICH } = require('./laufend.js');

const alle = Object.entries(MARKEN);

test('there are 24 brands for the player and 16 for the club, 6 and 4 of them for the main place', () => {
  const zaehle = (s, h) => alle.filter(([, m]) => m.s === s && m.h === h).length;
  assert.deepEqual([zaehle('ich', 1), zaehle('ich', 0), zaehle('club', 1), zaehle('club', 0)], [6, 18, 4, 12]);
});

test('every brand has a benefit, a goal and a wish the rules know', () => {
  for (const [k, m] of alle) {
    assert.ok(VORTEIL[m.v] && VORTEIL[m.v].length === 2, k);
    assert.ok(P.ZIELE.includes(m.g), k);
    assert.ok(P.WUENSCHE.includes(m.sucht[0]), k);
    assert.ok(m.z >= 0.8 && m.z <= 1.15 && m.br && m.m.startsWith('<'), k);
    assert.equal(!!m.brief, m.s === 'ich', k);
  }
  assert.equal(new Set(alle.map(([, m]) => m.v)).size, Object.keys(VORTEIL).length, 'no benefit without a brand');
});

test('the benefits of the player and the club do not overlap', () => {
  const von = (s) => new Set(alle.filter(([, m]) => m.s === s).map(([, m]) => m.v));
  assert.deepEqual([...von('ich')].filter((v) => von('club').has(v)), []);
});

test('the mark can be seen on the color of the brand', () => {
  const licht = (hex) => {
    const voll = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex;
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(voll.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const [k, m] of alle) {
    const [a, b] = [licht(m.f), licht(m.i)].sort((x, y) => y - x);
    assert.ok((a + 0.05) / (b + 0.05) >= 4.5, `${k}: ${((a + 0.05) / (b + 0.05)).toFixed(2)}`);
  }
});

test('a young career finds a partner', () => {
  const s = laufend();
  Object.assign(s.players.find((p) => p.id === ICH), { rating: 55, followers: 2000 });
  s.events = [];
  const rl = { rivalen: {}, extra: {}, zoff: {}, rivalenListe: [], camps: 0, partner: { zaehler: { shows: 0, scrims: 0 } } };
  assert.ok(alle.filter(([k, m]) => m.s === 'ich' && P.will(s, rl, k)).length >= 2);
  assert.ok(alle.filter(([k, m]) => m.s === 'club' && P.will(s, rl, k)).length >= 3);
});
