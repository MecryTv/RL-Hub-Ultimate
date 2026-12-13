'use strict';
// Opens the profile window with a small stand-in for the page and visits every tab.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { fensterTeile } = require('../addon/main.js');
const { start } = require('./umgebung.js');
const { ICH } = require('./laufend.js');
const { El, pause } = require('./dom.js');

async function oeffne({ ultimate = true } = {}) {
  const x = start((s) => { Object.assign(s.players.find((p) => p.id === ICH), { season: { games: 4, goals: 3, shots: 12 }, contractSeasons: 2, wage: 8800 }); });
  const fehler = [], klicks = [], body = new El('body'), kopf = new El('div');
  const w = {
    Intl, console: { error: (...a) => fehler.push(a.map((e) => e.stack || e).join(' ')) }, innerWidth: 1920, innerHeight: 1080, addEventListener() {}, removeEventListener() {}, setInterval() {}, clearInterval() {},
    S: { version: '0.2.0', career: structuredClone(x.s), starters: [ICH, 5, 6], social: null, saveId: 'a', logoLums: {} }, logoSrc: String, photoOf: () => null, render() {},
    I18N: { getLanguage: () => 'de', localeOf: () => 'de-DE', tl: (t) => t, ordinal: (n) => `${n}.`, dir: () => 'ltr', nationName: String },
    hub: { getSeasonHistory: async (n) => x.s.seasonHistory.find((s) => s.season === n) },
    MutationObserver: class { observe() {} }, DOMParser: class { parseFromString() { return { documentElement: new El('svg') }; } },
    document: { body, get activeElement() { return El.fokus; }, createElement: (tag) => new El(tag), getElementById: () => new El('div'), querySelector: () => kopf, addEventListener: (k, f) => { if (k === 'click') klicks.push(f); } },
  };
  w.window = w;
  vm.createContext(w);
  vm.runInContext(fensterTeile(path.join(__dirname, '..', 'addon'), {}, ultimate).skripte.find((s) => s.includes('__rlhuProfil')), w);
  klicks.forEach((f) => f({ target: { closest: () => kopf } }));
  await pause();
  const fenster = body.kinder[0], reiter = fenster.alle().filter((k) => k.attr.role === 'tab');
  return { fehler, fenster, reiter, text: () => fenster.textContent };
}

test('a click on the nameplate opens the profile with all its pages', async () => {
  const p = await oeffne();
  assert.deepEqual(p.fehler, []);
  assert.equal(p.fenster.offen, true);
  assert.match(p.text(), /Meine besten Plätze/);
  assert.equal(p.reiter.length, 3);
  assert.match(p.text(), /25\s%/, 'accuracy in the language of the hub');
  for (const r of p.reiter) { r.klick(); assert.equal(r.attr['aria-selected'], 'true'); await pause(); }
  assert.deepEqual(p.fehler, []);
});

test('the profile window also opens without the Ultimate part', async () => {
  const p = await oeffne({ ultimate: false });
  assert.deepEqual([p.reiter.length, p.fenster.offen, p.fehler], [3, true, []]);
});
