'use strict';
// Opens the profile window with a small stand-in for the page and visits every tab. Behind it is the real ultimate.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { fensterTeile } = require('../addon/main.js');
const { start } = require('./umgebung.js');
const { ICH } = require('./laufend.js');

class El {
  constructor(tag) { Object.assign(this, { tag, className: '', kinder: [], attr: {}, dataset: {}, hoert: {}, style: { setProperty: (k, v) => { this.style[k] = v; } }, classList: { toggle() {} } }); }
  append(...k) { this.kinder.push(...k); }
  replaceChildren(...k) { this.kinder = k; }
  setAttribute(k, v) { this.attr[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5)] = String(v); }
  addEventListener(k, f) { (this.hoert[k] ||= []).push(f); }
  set textContent(x) { this.kinder = [x]; }
  get textContent() { return this.kinder.map((k) => (k instanceof El ? k.textContent : String(k))).join(' '); }
  alle() { return [this, ...this.kinder.filter((k) => k instanceof El).flatMap((k) => k.alle())]; }
  querySelector(wahl) { const [, k, v] = /\[([\w-]+)(?:="([^"]*)")?\]/.exec(wahl); return this.alle().find((e) => e.attr[k] != null && (v == null || e.attr[k] === v)) || null; }
  querySelectorAll() { return this.alle().filter((k) => k.dataset.n != null); }
  contains(x) { return this.alle().includes(x); }
  klick() { assert.equal(this.attr.disabled, undefined, `${this.textContent} is disabled`); for (const f of this.hoert.click || []) f({ target: this }); }
  focus() { El.fokus = this; }
  showModal() { this.offen = true; }
  remove() {} scrollTo() {} close() {}
}
const pause = () => new Promise((f) => setTimeout(f, 20));

async function oeffne({ ultimate = true, tu } = {}) {
  const x = start((s) => { Object.assign(s.players.find((p) => p.id === ICH), { season: { games: 4, goals: 3, shots: 12 }, contractSeasons: 2, wage: 8800 }); });
  const fehler = [], klicks = [], body = new El('body'), kopf = new El('div'), rufe = [];
  const daten = () => ({ ok: true, version: '0.2.0', career: structuredClone(x.s), starters: [ICH, 5, 6], social: null, saveId: 'a', logoLums: {}, sponsor: 19600 });
  const w = {
    Intl, console: { error: (...a) => fehler.push(a.map((e) => e.stack || e).join(' ')) }, innerWidth: 1920, innerHeight: 1080, addEventListener() {}, removeEventListener() {}, setInterval() {}, clearInterval() {},
    S: daten(), logoSrc: String, photoOf: () => null, render() {},
    I18N: { getLanguage: () => 'de', localeOf: () => 'de-DE', tl: (t) => t, ordinal: (n) => `${n}.`, dir: () => 'ltr', nationName: String },
    hub: { getSeasonHistory: async (n) => x.s.seasonHistory.find((s) => s.season === n), setDayNote: async ({ day, text }) => { assert.equal(day, 'rlhu'); rufe.push(JSON.parse(text)); const r = (tu || x.tu)(JSON.parse(text)); return r.ok ? { ...daten(), ...r } : r; } },
    MutationObserver: class { observe() {} }, DOMParser: class { parseFromString() { return { documentElement: new El('svg') }; } },
    document: { body, get activeElement() { return El.fokus; }, createElement: (tag) => new El(tag), getElementById: () => new El('div'), querySelector: () => kopf, addEventListener: (k, f) => { if (k === 'click') klicks.push(f); } },
  };
  w.window = w;
  vm.createContext(w);
  vm.runInContext(fensterTeile(path.join(__dirname, '..', 'addon'), {}, ultimate).skripte.find((s) => s.includes('__rlhuProfil')), w);
  klicks.forEach((f) => f({ target: { closest: () => kopf } }));
  await pause();
  const fenster = body.kinder[0], reiter = fenster.alle().filter((k) => k.attr.role === 'tab');
  const knopf = (f) => { const k = fenster.querySelector(`[data-f="${f}"]`); assert.ok(k, `button ${f}`); return k; };
  return { x, w, fehler, fenster, reiter, rufe, knopf, klick: async (f) => { knopf(f).klick(); await pause(); }, text: () => fenster.textContent };
}

test('a click on the nameplate opens the profile with all its pages', async () => {
  const p = await oeffne();
  assert.deepEqual(p.fehler, []);
  assert.equal(p.fenster.offen, true);
  assert.match(p.text(), /Meine besten Plätze/);
  assert.equal(p.reiter.length, 4);
  assert.match(p.text(), /25\s%/, 'accuracy in the language of the hub');
  for (const r of p.reiter) { r.klick(); assert.equal(r.attr['aria-selected'], 'true'); await pause(); }
  assert.deepEqual(p.fehler, []);
});

test('the profile window also opens without the partners part', async () => {
  const p = await oeffne({ ultimate: false });
  assert.deepEqual([p.reiter.length, p.fenster.offen, p.fehler], [3, true, []]);
});

test('partners: prepared on the first visit, an offer opens as a letter and can be signed', async () => {
  const p = await oeffne();
  p.reiter[3].klick();
  await pause();
  assert.deepEqual(p.rufe, [{ art: 'start' }]);
  assert.match(p.reiter[3].textContent, /Partner 3/, 'three open offers');
  const o = p.x.s.rlhu.partner.ich.angebote[0];
  assert.match(p.text(), /Platz frei.*Platz frei.*Platz frei/s);
  await p.klick(`o-${o.k}`);
  assert.match(p.text(), /Hallo Ich, .*Was versprichst du/s);
  assert.equal(El.fokus.dataset.f, 'brief', 'the focus goes into the letter');
  await p.klick('stufe2');
  await p.klick('ja');
  assert.deepEqual(p.rufe.at(-1), { art: 'p-ja', k: o.k, stufe: 2 });
  const v = p.x.s.rlhu.partner.ich.plaetze[0];
  assert.deepEqual([v.k, v.stufe], [o.k, 2]);
  assert.match(p.text(), /0 von/);
  assert.match(p.reiter[3].textContent, /Partner 2/);
  await p.klick('weg0');
  assert.match(p.text(), /Wirklich auflösen/);
  await p.klick('doch0');
  await p.klick('weg0');
  await p.klick('ende0');
  assert.equal(p.x.s.rlhu.partner.ich.plaetze[0], null);
  assert.deepEqual(p.fehler, []);
});

test('partners of the club: seen and recommended, every brand is in the list', async () => {
  const p = await oeffne();
  p.reiter[3].klick();
  await pause();
  await p.klick('s-club');
  assert.match(p.text(), /Clubkasse.*19\.600/s);
  const k = p.x.s.rlhu.partner.club.angebote[1].k;
  await p.klick(`e-${k}`);
  assert.equal(p.x.s.rlhu.partner.club.empf, k);
  assert.match(p.text(), /Empfohlen/);
  await p.klick(`e-${k}`);
  assert.equal(p.x.s.rlhu.partner.club.empf, null);
  const zeilen = async () => { await p.klick('alle'); return p.fenster.alle().find((e) => e.attr['data-rolle'] === 'marken').kinder.length; };
  assert.equal(await zeilen(), 16);
  await p.klick('s-ich');
  assert.equal(await zeilen(), 24);
  assert.deepEqual(p.fehler, []);
});

test('partners: if the career cannot be prepared, the page says so and asks only once', async () => {
  const p = await oeffne({ tu: () => ({ ok: false, error: 'Nein.' }) });
  p.reiter[3].klick();
  await pause();
  assert.equal(p.rufe.length, 1);
  assert.match(p.text(), /Nein\./);
  await p.klick('start');
  assert.equal(p.rufe.length, 2);
});

test('partners: every state of a contract can be drawn', async () => {
  const p = await oeffne();
  p.reiter[3].klick();
  await pause();
  const rl = p.x.s.rlhu, vertrag = (mehr) => ({ k: 'flinqo', v: 'zuschauer', seit: '2028-02-23', ende: '2028-03-01', lohn: 4500, raten: 0, stufe: 1, ziel: { g: 'follower', n: 5000 }, sicher: 0, start: 299000, r: 0, st: 'laeuft', ...mehr });
  const neu = { ...rl.partner.ich.angebote[0], k: 'flinqo', v: 'zuschauer' };
  const faelle = { '1.000 von 5.000.*endet in 7 Tagen': {}, 'Ziel erreicht.*9.000.*Verlängern': { st: 'geschafft', bis: '2028-03-08', erreicht: 5000, neu }, 'Ziel verfehlt:\\s+10 von 5.000': { st: 'verfehlt', bis: '2028-03-08', erreicht: 10, neu: null }, 'kein Turnier.*Verlängern': { st: 'ohne', bis: '2028-03-08', neu } };
  for (const [soll, mehr] of Object.entries(faelle)) {
    rl.partner.ich.plaetze[0] = vertrag(mehr);
    Object.assign(p.w.S, { career: structuredClone(p.x.s) });
    await p.klick('s-ich');
    assert.match(p.text(), new RegExp(soll, 's'));
    if (mehr.neu) { await p.klick('weiter0'); assert.match(p.text(), /das lief gut mit uns/); await p.klick('spaeter'); }
  }
  p.x.s.userTeamId = -1;
  Object.assign(p.w.S, { career: structuredClone(p.x.s) });
  await p.klick('s-ich');
  assert.match(p.text(), /Ohne Club fragt gerade niemand an/);
  await p.klick('s-club');
  assert.match(p.text(), /Du hast gerade keinen Club/);
  assert.deepEqual(p.fehler, []);
});
