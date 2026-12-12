'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { neuer, punkteAus, neuestes, aktivieren } = require('../addon/updater.js');

const antwort = (json, ok = true) => async () => ({ ok, status: ok ? 200 : 403, json: async () => json });
const release = { tag_name: 'v0.2.0', body: '- One', assets: [{ name: 'RL-Hub-Ultimate-Setup.exe', digest: 'sha256:abc' }] };

test('compare versions like the Rust part', () => {
  for (const [a, b, soll] of [['0.2.0', '0.1.9', true], ['0.10.0', '0.9.0', true], ['0.2.0-beta.100', '0.2.0-beta.38', true], ['0.2.0', '0.2.0-beta.38', true], ['0.1.0', '0.1.0', false], ['0.1.0-beta.1', '0.1.0', false], ['nonsense', '0.1.0', false], [undefined, '0.1.0', false]]) {
    assert.equal(neuer(a, b), soll, `${a} newer than ${b}`);
  }
});

test('at most three bullet points from the release text, without Markdown', () => {
  const text = '## New\r\n\r\n- **Profile** shows [clubs](https://x.y)\r\n* `Titles` for 1v1\n  - Sub item\n- Three\n- Four\n\nText';
  assert.deepEqual(punkteAus(text), ['Profile shows clubs', 'Titles for 1v1', 'Three']);
  assert.deepEqual(punkteAus(null), []);
});

test('latest release: only if newer and only with a verified setup', async () => {
  assert.deepEqual(await neuestes(antwort(release), '0.1.0'), { version: '0.2.0', punkte: ['One'] });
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

test('"now" starts the update and closes the hub', async () => {
  const { lauf, pruefen } = aufbau('jetzt');
  await pruefen();
  assert.deepEqual(lauf.gezeigt, [{ version: '0.2.0', bisher: '0.1.0', punkte: ['One'] }]);
  assert.deepEqual([lauf.gestartet, lauf.beendet], [1, 1]);
});

test('if the EXE cannot be started, the hub stays open', async () => {
  const lauf = { beendet: 0, logs: [] };
  await aktivieren({
    version: '0.1.0', holen: antwort(release), log: (m) => lauf.logs.push(m), zeigen: async () => 'jetzt',
    starten: () => Promise.reject(new Error('ENOENT')), beenden: () => { lauf.beendet++; }, planen: () => {},
  })();
  assert.equal(lauf.beendet, 0);
  assert.match(lauf.logs.at(-1), /ENOENT/);
});

test('"later" lasts until the next start', async () => {
  const { lauf, pruefen } = aufbau('spaeter');
  await pruefen();
  await pruefen();
  assert.deepEqual([lauf.gezeigt.length, lauf.gestartet, lauf.beendet], [1, 0, 0]);
});

test('without an answer from the window the message comes back next time', async () => {
  const { lauf, pruefen } = aufbau(null);
  await pruefen();
  await pruefen();
  assert.equal(lauf.gezeigt.length, 2);
});

test('without internet nothing happens except a log entry', async () => {
  const { lauf, pruefen } = aufbau('jetzt', async () => { throw new Error('offline'); });
  await pruefen();
  assert.equal(lauf.gezeigt.length, 0);
  assert.match(lauf.logs[0], /offline/);
});
