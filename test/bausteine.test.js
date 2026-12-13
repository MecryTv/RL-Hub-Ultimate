'use strict';
// The building blocks of our windows, in a left-to-right and a right-to-left language.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { El } = require('./dom.js');

const quelle = fs.readFileSync(path.join(__dirname, '..', 'addon', 'bausteine.js'), 'utf8');
const bausteine = (l) => {
  const window = { I18N: { getLanguage: () => l, localeOf: () => l, tl: (t) => t } }, document = { createElement: (tag) => new El(tag) };
  return vm.runInNewContext(`(${quelle})`, { window, document })({ 'Against {name}': { de: 'Gegen {name}', ar: 'ضد {name}' } }, 'x-');
};

test('a name with a dot at the end keeps it there in Arabic', () => {
  const { t, h, reihe } = bausteine('ar'), name = 'Atow.\u200e';
  assert.equal(t('Against {name}', { name: 'Atow.' }), `ضد ${name}`);
  assert.deepEqual(h('b', null, 'Atow.', 'zen', 'zen & Atow.').kinder, [name, 'zen', `zen & ${name}`]);
  assert.equal(reihe('Atow.', 'FURIA'), `${name}، FURIA`);
  const arabisch = 'انتهى.';
  assert.deepEqual(h('b', null, arabisch, 7).kinder, [arabisch, 7]);
});

test('nothing is added in the other languages', () => {
  const { t, h, reihe } = bausteine('de');
  assert.equal(t('Against {name}', { name: 'Atow.' }), 'Gegen Atow.');
  assert.deepEqual(h('b', null, 'Atow.').kinder, ['Atow.']);
  assert.equal(reihe('Atow.', 'FURIA'), 'Atow., FURIA');
});
