'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { aktivieren, PREISE } = require('../addon/trainer.js');

const hub = () => ({ COACHES: { reid: { name: 'Tom', price: 10000, xp: 1.25 }, okafor: { price: 30000 }, lindqvist: { price: 60000 }, moreau: { price: 100000 }, sato: { price: 175000 }, vance: { name: 'Gyro', price: 250000, xp: 4 } } });

test('the new prices are in the table the hub reads', () => {
  const engine = hub();
  aktivieren({ engine });
  assert.deepEqual(Object.fromEntries(Object.entries(engine.COACHES).map(([k, c]) => [k, c.price])), { reid: 15000, okafor: 45000, lindqvist: 100000, moreau: 200000, sato: 400000, vance: 750000 });
  assert.deepEqual([engine.COACHES.vance.name, engine.COACHES.vance.xp], ['Gyro', 4], 'everything else stays');
});

test('a hub with another table turns the feature off and changes nothing', () => {
  assert.throws(() => aktivieren({ engine: {} }), /COACHES/);
  const engine = hub();
  delete engine.COACHES.sato;
  assert.throws(() => aktivieren({ engine }), /COACHES/);
  assert.equal(engine.COACHES.vance.price, 250000);
});

test('an unknown coach in the table keeps the price of the hub', () => {
  const engine = hub();
  engine.COACHES.neu = { price: 5 };
  aktivieren({ engine });
  assert.equal(engine.COACHES.neu.price, 5);
  assert.equal(Object.keys(PREISE).length, 6);
});
