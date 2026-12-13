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
  assert.deepEqual(fensterTeile(addon, {}, false).skripte.length, skripte.length - 1, 'without its part in the main process there is no Ultimate tab');
});

test('every text of the Ultimate tab is translated, by us or by the hub', () => {
  // These are in the hub's own dictionary. The main process has no access to it.
  const vomHub = new Set(['Today', 'Opponent', 'Best of {n}', '{n} followers', 'Wins', 'Goals', 'Matches', 'Rating', 'Followers', 'Waiting', 'Kickoffs']);
  const { TEXT } = require('../addon/regeln.js');
  const lies = (datei) => fs.readFileSync(path.join(addon, datei), 'utf8');
  const texte = (code) => [...code.matchAll(/(?<![\w.])(?:t|nein)\((?:[^()]*?\? )?'((?:[^'\\]|\\.)+)'(?: : '((?:[^'\\]|\\.)+)')?/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean);
  const main = texte(lies('ultimate.js')), fenster = texte(lies('ultimate-fenster.js'));
  assert.ok(main.length > 15 && fenster.length > 80, `${main.length} ${fenster.length}`);
  for (const text of [...main, ...Object.values(TEXT.grund), ...Object.values(TEXT.weg)]) assert.ok(worte[text], text);
  for (const text of fenster) assert.ok(worte[text] || vomHub.has(text), text);
});
