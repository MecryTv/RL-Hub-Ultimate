'use strict';
// Opens the profile window with a small stand-in for the page and visits every tab.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { fensterTeile } = require('../addon/main.js');
const { laufend, ICH } = require('./laufend.js');

class El {
  constructor(tag) { Object.assign(this, { tag, className: '', kinder: [], attr: {}, dataset: {}, hoert: {}, style: { setProperty: (k, v) => { this.style[k] = v; } }, classList: { toggle() {} } }); }
  append(...k) { this.kinder.push(...k); }
  replaceChildren(...k) { this.kinder = k; }
  setAttribute(k, v) { this.attr[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5)] = String(v); }
  addEventListener(k, f) { (this.hoert[k] ||= []).push(f); }
  set textContent(x) { this.kinder = [x]; }
  get textContent() { return this.kinder.map((k) => (k instanceof El ? k.textContent : String(k))).join(' '); }
  alle() { return [this, ...this.kinder.filter((k) => k instanceof El).flatMap((k) => k.alle())]; }
  querySelectorAll() { return this.alle().filter((k) => k.dataset.n != null); }
  klick() { for (const f of this.hoert.click || []) f({ target: this }); }
  showModal() { this.offen = true; }
  remove() {} focus() {} scrollTo() {} close() {}
}

test('a click on the nameplate opens the profile with all its pages', async () => {
  const career = laufend(), fehler = [], klicks = [], body = new El('body');
  Object.assign(career.players.find((p) => p.id === ICH), { season: { games: 4, goals: 3, shots: 12 }, contractSeasons: 2, wage: 8800 });
  const kopf = new El('div');
  const w = {
    Intl, console: { error: (...a) => fehler.push(a.map((x) => x.stack || x).join(' ')) }, innerWidth: 1920, innerHeight: 1080, addEventListener() {}, removeEventListener() {}, setInterval() {}, clearInterval() {},
    S: { career, starters: [ICH, 5, 6], social: null, saveId: 'a', logoLums: {} }, logoSrc: String, photoOf: () => null,
    I18N: { getLanguage: () => 'de', localeOf: () => 'de-DE', tl: (x) => x, ordinal: (n) => `${n}.`, dir: () => 'ltr', nationName: String },
    hub: { getSeasonHistory: async (n) => career.seasonHistory.find((s) => s.season === n) },
    MutationObserver: class { observe() {} }, DOMParser: class { parseFromString() { return { documentElement: new El('svg') }; } },
    document: { body, createElement: (tag) => new El(tag), getElementById: () => new El('div'), querySelector: () => kopf, addEventListener: (k, f) => { if (k === 'click') klicks.push(f); } },
  };
  w.window = w;
  vm.createContext(w);
  const skript = fensterTeile(path.join(__dirname, '..', 'addon'), {}).skripte.find((s) => s.includes('__rlhuProfil'));
  vm.runInContext(skript, w);
  klicks.forEach((f) => f({ target: { closest: () => kopf } }));
  await new Promise((f) => setTimeout(f, 30));
  assert.deepEqual(fehler, []);
  const fenster = body.kinder[0];
  assert.equal(fenster.offen, true);
  assert.match(fenster.textContent, /Meine besten Plätze/);
  const reiter = fenster.alle().filter((k) => k.attr.role === 'tab');
  assert.equal(reiter.length, 3);
  assert.match(fenster.textContent, /25\s%/, 'accuracy in the language of the hub');
  for (const r of reiter) { r.klick(); assert.equal(r.attr['aria-selected'], 'true'); }
  assert.deepEqual(fehler, []);
});
