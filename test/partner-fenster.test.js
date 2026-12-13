'use strict';
// The partners in the hub's window "Sponsors": a small stand-in for the page draws the window, behind it is the real ultimate.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { fensterTeile } = require('../addon/main.js');
const { start } = require('./umgebung.js');
const { ICH } = require('./laufend.js');
const { El, pause } = require('./dom.js');

const mit = (klasse, ...kinder) => { const e = new El('div'); e.className = klasse; e.append(...kinder); return e; };

async function oeffne({ tu, sponsoren = { open: true, need: 50000 }, modus = true } = {}) {
  const x = start((s) => { Object.assign(s.players.find((p) => p.id === ICH), { contractSeasons: 2, wage: 8800 }); });
  const fehler = [], rufe = [], meldungen = [];
  const daten = () => ({ ok: true, version: '0.2.0', career: structuredClone(x.s), player: { sponsors: sponsoren }, saveId: p.saveId });
  const p = { saveId: 'a' };
  // The page of the hub: the tile in the agency and the open window, both drawn anew every time
  let kachel, fenster, offen = true;
  const w = {
    Intl, console: { error: (...a) => fehler.push(a.map((e) => e.stack || e).join(' ')) }, S: daten(), showToast: (text) => meldungen.push(text),
    isPlayerMode: () => modus, fmtMoney: (n) => `$${n}`, fifaPanelHtml: ({ title, attrs }) => `PANEL ${title}${attrs}`, agencySponsorsPanelHtml: () => 'HUB-KACHEL',
    mediaWindowHtml: () => 'HUB-FENSTER',
    render() {
      kachel = Object.assign(mit('agency-panel', mit('panel-title', 'Sponsoren')), { html: w.agencySponsorsPanelHtml() });
      kachel.setAttribute('data-key', 'media');
      const html = offen ? w.mediaWindowHtml() : null;
      fenster = html && Object.assign(mit('two-blocks media-screen', mit('tb-col', mit('tb-title', 'Sponsoren')), mit('mo-cards', html === 'HUB-FENSTER' ? 'Aufträge des Hubs' : ''), mit('tb-scroll')), { html });
    },
    I18N: { getLanguage: () => 'de', localeOf: () => 'de-DE', tl: (t, n) => t.replace('{n}', (n || {}).n), ordinal: (n) => `${n}.`, dir: () => 'ltr' },
    hub: { setDayNote: async ({ day, text }) => { assert.equal(day, 'rlhu'); rufe.push(JSON.parse(text)); const r = (tu || x.tu)(JSON.parse(text)); return r.ok ? { ...daten(), ...r } : r; } },
    DOMParser: class { parseFromString() { return { documentElement: new El('svg') }; } },
    document: { get activeElement() { return El.fokus || new El('body'); }, createElement: (tag) => new El(tag), querySelector: (wahl) => (wahl.startsWith('.agency-panel') ? kachel.querySelector('.panel-title') : fenster) },
  };
  w.window = w;
  El.fokus = null;
  vm.createContext(w);
  vm.runInContext(fensterTeile(path.join(__dirname, '..', 'addon'), {}).skripte.find((s) => s.includes('__rlhuPartner')), w);
  await pause();
  const knopf = (f) => { const k = fenster.querySelector(`[data-f="${f}"]`); assert.ok(k, `button ${f}`); return k; };
  return Object.assign(p, {
    x, w, fehler, rufe, meldungen, knopf, kachel: () => kachel, fenster: () => fenster, text: () => fenster.textContent,
    klick: async (f) => { const k = knopf(f); k.focus(); k.klick(); await pause(); },
    neu: async () => { w.S = { ...daten() }; w.render(); await pause(); }, zu: () => { offen = false; w.render(); }, auf: () => { offen = true; w.render(); },
  });
}

test('the jobs of the hub stay the first page, the partners are one click away', async () => {
  const p = await oeffne();
  assert.match(p.text(), /Aufträge des Hubs/);
  assert.equal(p.fenster().html, 'HUB-FENSTER');
  assert.equal(p.kachel().html, 'HUB-KACHEL');
  assert.deepEqual(p.rufe, [], 'nothing is prepared before somebody looks');
  await p.klick('s-ich');
  assert.doesNotMatch(p.text(), /Aufträge des Hubs/);
  assert.deepEqual(p.rufe, [{ art: 'start' }]);
  await p.klick('s-auftraege');
  assert.match(p.text(), /Aufträge des Hubs/);
  assert.deepEqual(p.fehler, []);
});

test('an offer opens as a letter, can be signed and ended', async () => {
  const p = await oeffne();
  await p.klick('s-ich');
  assert.match(p.knopf('s-ich').textContent, /3/, 'three open offers');
  assert.match(p.kachel().textContent, /Sponsoren 3/, 'also on the tile in the agency');
  assert.match(p.text(), /Platz frei.*Platz frei.*Platz frei/s);
  const o = p.x.s.rlhu.partner.ich.angebote[0];
  await p.klick(`w-o-${o.k}`);
  assert.match(p.text(), /Hallo Ich, .*Was versprichst du/s);
  assert.equal(El.fokus.dataset.f, `w-o-${o.k}`, 'the keyboard stays on the card');
  await p.klick('stufe2');
  await p.klick('ja');
  assert.deepEqual(p.rufe.at(-1), { art: 'p-ja', k: o.k, stufe: 2 });
  const v = p.x.s.rlhu.partner.ich.plaetze[0];
  assert.deepEqual([v.k, v.stufe], [o.k, 2]);
  assert.match(p.text(), /0 von/);
  assert.match(p.knopf('s-ich').textContent, /2/);
  assert.match(p.text(), new RegExp(`\\$${v.lohn} im Monat`));
  await p.klick('weg');
  assert.match(p.text(), /Wirklich auflösen/);
  await p.klick('doch');
  await p.klick('weg');
  await p.klick('ende');
  assert.equal(p.x.s.rlhu.partner.ich.plaetze[0], null);
  p.zu();
  assert.deepEqual([p.fehler, p.meldungen], [[], []]);
});

test('an offer can be declined, the next thing to read is selected', async () => {
  const p = await oeffne();
  await p.klick('s-ich');
  const [a, b] = p.x.s.rlhu.partner.ich.angebote.map((o) => o.k);
  await p.klick(`w-o-${a}`);
  await p.klick('nein');
  assert.deepEqual(p.rufe.at(-1), { art: 'p-nein', k: a });
  assert.equal(p.knopf(`w-o-${b}`).attr['aria-pressed'], 'true');
  assert.deepEqual(p.fehler, []);
});

test('partners of the club: seen and recommended, every brand is in the list', async () => {
  const p = await oeffne();
  await p.klick('s-ich');
  await p.klick('s-club');
  const k = p.x.s.rlhu.partner.club.angebote[1].k;
  await p.klick(`w-o-${k}`);
  assert.match(p.text(), /unterschreibt jeden Montag/);
  await p.klick('ja');
  assert.equal(p.x.s.rlhu.partner.club.empf, k);
  assert.match(p.text(), /Empfohlen/);
  await p.klick('ja');
  assert.equal(p.x.s.rlhu.partner.club.empf, null);
  const zeilen = async () => { await p.klick('w-alle'); return p.fenster().querySelector('[data-rolle="marken"]').kinder.length; };
  assert.equal(await zeilen(), 16);
  await p.klick('s-ich');
  assert.equal(await zeilen(), 24);
  assert.deepEqual(p.fehler, []);
});

test('below 50,000 followers the hub has no jobs yet, but the partners are there', async () => {
  const p = await oeffne({ sponsoren: { open: false, need: 50000 } });
  assert.match(p.kachel().html, /PANEL Sponsors.*data-action="see-all" data-key="media"/);
  assert.equal(p.knopf('s-ich').attr['aria-pressed'], 'true');
  assert.match(p.text(), /Platz frei/);
  await p.klick('s-auftraege');
  assert.match(p.text(), /Brands only come to players with 50\.000 followers/);
  assert.deepEqual(p.fehler, []);
});

test('outside of the player career the window of the hub stays as it is', async () => {
  const p = await oeffne({ modus: false, sponsoren: { open: false } });
  assert.deepEqual([p.kachel().html, p.fenster().html, p.text().includes('Meine Partner'), p.rufe, p.fehler], ['HUB-KACHEL', 'HUB-FENSTER', false, [], []]);
});

test('if the career cannot be prepared, the page says so and asks only once', async () => {
  const p = await oeffne({ tu: () => ({ ok: false, error: 'Nein.' }) });
  await p.klick('s-ich');
  assert.equal(p.rufe.length, 1);
  assert.match(p.text(), /Nein\./);
  await p.klick('start');
  assert.equal(p.rufe.length, 2);
});

test('the error of one career does not stay for the next one', async () => {
  let kaputt = true;
  const p = await oeffne({ tu: (a) => (kaputt ? { ok: false, error: 'Nein.' } : p.x.tu(a)) });
  await p.klick('s-ich');
  assert.match(p.text(), /Nein\./);
  kaputt = false;
  p.saveId = 'b';
  await p.neu();
  await p.klick('s-ich');
  assert.match(p.text(), /Platz frei/);
});

test('nothing dangerous stays open: the question before ending is gone after closing, the level after signing or declining', async () => {
  const p = await oeffne();
  await p.klick('s-ich');
  const [a, b] = p.x.s.rlhu.partner.ich.angebote.map((o) => o.k);
  await p.klick(`w-o-${a}`);
  await p.klick('stufe2');
  await p.klick('nein');
  assert.equal(p.knopf('stufe1').attr['aria-pressed'], 'true', `${b} starts at normal again`);
  await p.klick('ja');
  await p.klick('weg');
  assert.match(p.text(), /Wirklich auflösen/);
  p.zu(); p.auf();
  assert.doesNotMatch(p.text(), /Wirklich auflösen/);
  assert.deepEqual(p.fehler, []);
});

test('lists stay where they are and the keyboard keeps its place when the hub draws everything again', async () => {
  const p = await oeffne();
  await p.klick('s-ich');
  await p.klick('w-alle');
  p.fenster().querySelector('.mo-cards').scrollTop = 120;
  p.fenster().querySelector('[data-rolle="marken"]').scrollTop = 300;
  p.w.render();
  assert.deepEqual(['.mo-cards', '[data-rolle="marken"]'].map((w) => p.fenster().querySelector(w).scrollTop), [120, 300]);
  await p.klick('s-club');
  assert.equal(p.fenster().querySelector('.mo-cards').scrollTop, 0, 'another page starts at the top');
  await p.klick('s-ich');
  const o = p.x.s.rlhu.partner.ich.angebote[0];
  await p.klick(`w-o-${o.k}`);
  await p.klick('ja');
  assert.match(El.fokus.dataset.f, /^w-p\d$/, 'the button is gone, so the contract gets the focus');
  assert.ok(p.fenster().contains(El.fokus));
});

test('a new club or one without a name', async () => {
  const p = await oeffne();
  await p.klick('s-ich');
  p.x.s.userTeamId = 14;
  Object.assign(p.x.s.teams.find((c) => c.id === 14), { name: '' });
  await p.neu();
  assert.match(p.knopf('s-club').textContent, /Club/);
  assert.equal(p.x.s.rlhu.clubId, 14, 'the partners of the old club are not shown under the new one');
  assert.deepEqual(p.fehler, []);
});

test('nothing can be signed while a match is waiting', async () => {
  const p = await oeffne();
  await p.klick('s-ich');
  p.x.s.pendingMatch = { seriesId: 1 };
  await p.neu();
  assert.equal(p.knopf('ja').attr.disabled, '');
  assert.deepEqual(p.fehler, []);
});

test('every state of a contract can be drawn', async () => {
  const p = await oeffne();
  await p.klick('s-ich');
  const rl = p.x.s.rlhu, vertrag = (mehr) => ({ k: 'flinqo', v: 'zuschauer', seit: '2028-02-23', ende: '2028-03-01', lohn: 4500, raten: 0, stufe: 1, ziel: { g: 'follower', n: 5000 }, sicher: 0, start: 299000, r: 0, st: 'laeuft', ...mehr });
  const neu = { ...rl.partner.ich.angebote[0], k: 'flinqo', v: 'zuschauer' };
  const faelle = { 'endet in 7 Tagen.*1.000 von 5.000': {}, 'Ziel erreicht.*\\$9000.*15 %.*Verlängern': { st: 'geschafft', bis: '2028-03-08', erreicht: 5000, neu }, 'Ziel verfehlt:\\s+10 von 5.000.*Platz frei machen': { st: 'verfehlt', bis: '2028-03-08', erreicht: 10, neu: null }, 'gab es kein Turnier.*Verlängern': { st: 'ohne', bis: '2028-03-08', neu } };
  for (const [soll, mehr] of Object.entries(faelle)) {
    rl.partner.ich.plaetze[0] = vertrag(mehr);
    await p.neu();
    await p.klick('w-p0');
    assert.match(p.text(), new RegExp(soll, 's'));
  }
  p.x.s.userTeamId = -1;
  await p.neu();
  await p.klick('w-p1');
  assert.match(p.text(), /Ohne Club fragt gerade niemand an/);
  await p.klick('s-club');
  assert.match(p.text(), /Du hast gerade keinen Club/);
  assert.deepEqual(p.fehler, []);
});
