'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { neuer, punkteAus, neuestes, aktivieren } = require('../addon/updater.js');

const antwort = (json, ok = true) => async () => ({ ok, status: ok ? 200 : 403, json: async () => json });
const release = { tag_name: 'v0.2.0', body: '- Eins', assets: [{ name: 'RL-Hub-Ultimate-Setup.exe', digest: 'sha256:abc' }] };

test('Versionen vergleichen wie im Rust-Teil', () => {
  for (const [a, b, soll] of [['0.2.0', '0.1.9', true], ['0.10.0', '0.9.0', true], ['0.2.0-beta.100', '0.2.0-beta.38', true], ['0.2.0', '0.2.0-beta.38', true], ['0.1.0', '0.1.0', false], ['0.1.0-beta.1', '0.1.0', false], ['Unsinn', '0.1.0', false], [undefined, '0.1.0', false]]) {
    assert.equal(neuer(a, b), soll, `${a} neuer als ${b}`);
  }
});

test('höchstens drei Punkte aus dem Release-Text, ohne Markdown', () => {
  const text = '## Neu\r\n\r\n- **Profil** zeigt [Stationen](https://x.y)\r\n* `Titel` für 1v1\n  - Unterpunkt\n- Drei\n- Vier\n\nText';
  assert.deepEqual(punkteAus(text), ['Profil zeigt Stationen', 'Titel für 1v1', 'Drei']);
  assert.deepEqual(punkteAus(null), []);
});

test('neuestes Release: nur neuer und nur mit geprüftem Setup', async () => {
  assert.deepEqual(await neuestes(antwort(release), '0.1.0'), { version: '0.2.0', punkte: ['Eins'] });
  assert.equal(await neuestes(antwort(release), '0.2.0'), null);
  assert.equal(await neuestes(antwort({ ...release, assets: [{ name: 'RL-Hub-Ultimate-Setup.exe', digest: null }] }), '0.1.0'), null);
  assert.equal(await neuestes(antwort({ ...release, assets: [] }), '0.1.0'), null);
  await assert.rejects(neuestes(antwort({}, false), '0.1.0'), /403/);
});

function aufbau(wahl, holen = antwort(release)) {
  const lauf = { gezeigt: [], beendet: 0, gestartet: 0, logs: [] };
  const pruefen = aktivieren({
    version: '0.1.0', holen, log: (m) => lauf.logs.push(m),
    zeigen: async (d) => { lauf.gezeigt.push(d); return wahl; },
    starten: () => { lauf.gestartet++; }, beenden: () => { lauf.beendet++; }, planen: () => {},
  });
  return { lauf, pruefen };
}

test('Jetzt startet das Update und beendet den Hub', async () => {
  const { lauf, pruefen } = aufbau('jetzt');
  await pruefen();
  assert.deepEqual(lauf.gezeigt, [{ version: '0.2.0', bisher: '0.1.0', punkte: ['Eins'] }]);
  assert.deepEqual([lauf.gestartet, lauf.beendet], [1, 1]);
});

test('lässt sich die EXE nicht starten, bleibt der Hub offen', async () => {
  const lauf = { beendet: 0, logs: [] };
  await aktivieren({
    version: '0.1.0', holen: antwort(release), log: (m) => lauf.logs.push(m), zeigen: async () => 'jetzt',
    starten: () => Promise.reject(new Error('ENOENT')), beenden: () => { lauf.beendet++; }, planen: () => {},
  })();
  assert.equal(lauf.beendet, 0);
  assert.match(lauf.logs.at(-1), /ENOENT/);
});

test('Später gilt bis zum nächsten Start', async () => {
  const { lauf, pruefen } = aufbau('spaeter');
  await pruefen();
  await pruefen();
  assert.deepEqual([lauf.gezeigt.length, lauf.gestartet, lauf.beendet], [1, 0, 0]);
});

test('ohne Antwort aus dem Fenster kommt die Meldung beim nächsten Mal wieder', async () => {
  const { lauf, pruefen } = aufbau(null);
  await pruefen();
  await pruefen();
  assert.equal(lauf.gezeigt.length, 2);
});

test('ohne Internet passiert nichts außer einem Eintrag im Protokoll', async () => {
  const { lauf, pruefen } = aufbau('jetzt', async () => { throw new Error('offline'); });
  await pruefen();
  assert.equal(lauf.gezeigt.length, 0);
  assert.match(lauf.logs[0], /offline/);
});
