'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { attach, funktionen, darfTeamfarbe, protokoll, marke } = require('../addon/main.js');

const temp = (t) => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'rlhu-'));
  t.after(() => fs.rmSync(ordner, { recursive: true, force: true }));
  return ordner;
};

test('eine kaputte Funktion stoppt die nächste nicht', () => {
  const logs = [];
  let lief = false;
  funktionen([['Kaputt', () => { throw new Error('Stelle fehlt'); }], ['Heil', () => { lief = true; }]], (m) => logs.push(m));
  assert.equal(lief, true);
  assert.deepEqual(logs, ['Kaputt ist aus: Stelle fehlt', 'Heil ist an']);
});

test('Teamfarbe nur mit der getesteten Hub-Version und erst nach dem Testmatch', () => {
  const frei = { getestet: '0.2.0-beta.38', teamfarbe: true };
  const gesperrt = { ...frei, teamfarbe: false };
  assert.equal(darfTeamfarbe('0.2.0-beta.38', frei), true);
  assert.equal(darfTeamfarbe('0.2.0-beta.39', frei), false);
  assert.equal(darfTeamfarbe(undefined, frei), false);
  assert.equal(darfTeamfarbe('0.2.0-beta.38', gesperrt), false);
  assert.equal(darfTeamfarbe('0.2.0-beta.38', gesperrt, 'orange'), true, 'das Testmatch selbst');
  assert.equal(darfTeamfarbe('0.2.0-beta.39', gesperrt, 'orange'), false);
  assert.equal(darfTeamfarbe('0.2.0-beta.38', {}), false);
});

test('zweimal laden schadet nicht', (t) => {
  const ordner = path.join(temp(t), 'addon');
  fs.mkdirSync(ordner);
  assert.equal(attach({ ordner }), 'ok');
  assert.equal(attach({ ordner }), 'schon da');
});

test('Protokoll wird über 1 MB gekürzt und behält das Ende', (t) => {
  const datei = path.join(temp(t), 'log.txt');
  fs.writeFileSync(datei, 'a\n'.repeat(700000) + 'letzte Zeile\n');
  protokoll(datei)('neu');
  const text = fs.readFileSync(datei, 'utf8');
  assert.ok(text.length < 300000, String(text.length));
  assert.match(text, /letzte Zeile\n.* neu\n$/);
});

test('Kennzeichnung je nach Installationsart', () => {
  assert.equal(marke(null), 'RL Hub Ultimate');
  assert.equal(marke({ art: 'voll' }), 'RL Hub Ultimate');
  assert.equal(marke({ art: 'erweiterung' }), '+ Ultimate');
});
