'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { fensterTeile } = require('../addon/main.js');

const addon = path.join(__dirname, '..', 'addon');
const worte = JSON.parse(fs.readFileSync(path.join(addon, 'sprachen.json'), 'utf8'));
const platzhalter = (s) => (s.match(/\{\w+\}/g) || []).sort().join();

test('every text exists in all five translations, with the same placeholders', () => {
  for (const [englisch, texte] of Object.entries(worte)) {
    assert.deepEqual(Object.keys(texte).sort(), ['ar', 'de', 'es', 'fr', 'pt'], englisch);
    for (const [code, text] of Object.entries(texte)) assert.equal(platzhalter(text), platzhalter(englisch), `${code}: ${englisch}`);
  }
});

test('no translated text is left over', () => {
  const code = fs.readdirSync(addon).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(addon, f), 'utf8')).join('\n');
  for (const englisch of Object.keys(worte)) assert.ok(code.includes(`'${englisch}'`), englisch);
});

test('the scripts for the hub window are valid, even with special characters in the data', () => {
  const { css, skripte } = fensterTeile(addon, { marke: '+ "Ultimate" </script>' });
  assert.ok(css.includes('.rlhu-marke') && css.includes('.rlhu-profil'));
  for (const s of skripte) assert.doesNotThrow(() => new Function(`${s};0`));
});
