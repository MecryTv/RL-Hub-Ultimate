'use strict';
// The training tile and its first page in the hub window (W-0023), with a small stand-in for the start screen.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { fensterTeile } = require('../addon/main.js');
const { El, pause } = require('./dom.js');

const TUER = '<div class="pm"><div class="pm-wrap pm-three"><div class="pm-tiles three">'
  + '<button class="pm-tile pm-door-career" data-action="pre-career"></button><button class="pm-tile pm-door-kick" data-action="pre-kickoff"></button>'
  + '<button class="pm-tile pm-door-world" data-action="pre-worlds"></button></div></div></div>';
const DATEN = { v: 1, rl: {}, formate: { '1v1': { s: 9.64, u: 3, tests: 2, testErg: [true] } }, spiele: [] };

function oeffne({ sprache = 'de' } = {}) {
  const app = new El('div'), klicks = [], log = [], gestartet = [], renders = [];
  const w = {
    Intl, console: { log: (x) => log.push(x), error: (...a) => { throw new Error(a.join(' ')); } },
    I18N: { getLanguage: () => sprache, localeOf: () => 'de-DE', tl: (x) => x, ordinal: (n) => `${n}.`, dir: () => 'ltr', nationName: String },
    S: { version: '0.2.0' }, logoSrc: String, photoOf: () => null, showToast() {},
    preDoorHtml: () => TUER, render: () => renders.push(1),
    hub: { kickoffStart: async (o) => { gestartet.push(o); return { ok: true, kickoff: true }; } },
    MutationObserver: class { observe() {} }, DOMParser: class { parseFromString() { return { documentElement: new El('svg') }; } },
    document: { body: new El('body'), createElement: (tag) => new El(tag), getElementById: (id) => (id === 'app' ? app : null), querySelector: () => null,
      addEventListener: (k, f) => { if (k === 'click') klicks.push(f); } },
  };
  w.window = w;
  vm.createContext(w);
  const skript = fensterTeile(path.join(__dirname, '..', 'addon'), {}, true).skripte.find((s) => s.includes('__rlhuTraining'));
  assert.ok(skript, 'the training script is part of the window');
  vm.runInContext(skript, w);
  const knopf = (text) => app.alle().find((e) => e.tag === 'button' && e.textContent.trim() === text);
  return { w, app, log, gestartet, renders, knopf, tuer: () => w.preDoorHtml(), klick: () => klicks.forEach((f) => f({ target: { closest: (x) => (x === '[data-rlhu-training]' ? {} : null) } })) };
}

test('no tile before the main process has sent the data, then one between Kick Off and the World Editor', () => {
  const x = oeffne();
  assert.deepEqual(x.log, ['rlhu-training:{"art":"laden"}']);
  assert.equal(x.tuer(), TUER);
  x.w.__rlhuTraining(DATEN);
  assert.equal(x.renders.length, 1, 'the start screen is drawn again with the tile');
  const html = x.tuer();
  assert.ok(html.indexOf('pm-door-kick') < html.indexOf('pm-door-training') && html.indexOf('pm-door-training') < html.indexOf('pm-door-world'));
  assert.ok(html.includes('pm-tiles three rlhu-t-vier') && html.includes('pm-wrap pm-three rlhu-t-vier'));
  assert.ok(html.includes('>Training<'));
});

test('a click on the tile shows the page with the 1v1 rank and the training rank', () => {
  const x = oeffne();
  x.w.__rlhuTraining(DATEN);
  x.klick();
  const text = x.app.textContent;
  assert.match(text, /Dein Rang in Rocket League/);
  assert.match(text, /Stammspieler I/);
  assert.match(text, /Punkte: 64/, "the dictionary already has {n} points as \"Punkte: {n}\"");
  assert.match(text, /Noch 2 Testmatches/);
  assert.ok(x.knopf('Silber'), 'the real ranks in the player\'s language');
});

test('choosing Gold II and saving sends the setup to the main process', () => {
  const x = oeffne();
  x.w.__rlhuTraining(DATEN);
  x.klick();
  x.knopf('Gold').klick();
  x.knopf('II').klick();
  x.knopf('Speichern').klick();
  assert.equal(x.log.at(-1), 'rlhu-training:{"art":"einrichten","rl":{"1v1":{"rl":2,"stufe":1},"2v2":{"rl":2,"stufe":0},"3v3":{"rl":2,"stufe":0}}}');
});

test('"I don\'t know" sends no rank, the test matches decide', () => {
  const x = oeffne();
  x.w.__rlhuTraining(DATEN);
  x.klick();
  x.app.alle().find((e) => e.tag === 'button' && /Weiß ich nicht/.test(e.textContent)).klick();
  x.knopf('Speichern').klick();
  assert.equal(x.log.at(-1), 'rlhu-training:{"art":"einrichten","rl":{"1v1":null,"2v2":{"rl":2,"stufe":0},"3v3":{"rl":2,"stufe":0}}}');
});

test('"Play 1v1" starts a 1v1 training match through Kick Off', async () => {
  const x = oeffne();
  x.w.__rlhuTraining(DATEN);
  x.klick();
  x.knopf('1v1 spielen').klick();
  await pause();
  assert.deepEqual(JSON.parse(JSON.stringify(x.gestartet)), [{ rlhuTraining: { format: '1v1', rl: { '1v1': { rl: 2, stufe: 0 } } }, bestOf: 1 }]);
  assert.deepEqual(JSON.parse(JSON.stringify(x.w.S)), { ok: true, kickoff: true }, 'the hub gets the match state');
});

test('review I1 and M7: Play sends the chosen rank along, and a double click starts one match', async () => {
  const x = oeffne();
  x.w.__rlhuTraining(DATEN);
  x.klick();
  x.knopf('Diamant').klick();
  x.knopf('III').klick();
  x.knopf('1v1 spielen').klick();
  x.knopf('1v1 spielen') && x.knopf('1v1 spielen').klick();
  await pause();
  assert.equal(x.gestartet.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(x.gestartet[0])), { rlhuTraining: { format: '1v1', rl: { '1v1': { rl: 4, stufe: 2 } } }, bestOf: 1 });
});

test('three rows, 1v1, 2v2 and 3v3, each with its own Play: no outnumbered formats for now', async () => {
  const x = oeffne();
  x.w.__rlhuTraining(DATEN);
  x.klick();
  assert.ok(x.knopf('1v1 spielen') && x.knopf('2v2 spielen') && x.knopf('3v3 spielen'));
  assert.ok(!/1v2|2v1|1v3|2v3|3v1|3v2/.test(x.app.textContent));
  x.knopf('2v2 spielen').klick();
  await pause();
  assert.equal(x.gestartet[0].rlhuTraining.format, '2v2');
});
