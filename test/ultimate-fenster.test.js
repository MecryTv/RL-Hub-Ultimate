'use strict';
// The tab with stand-ins for the hub's page: what it sends to the hub and whether every page can be drawn.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const R = require('../addon/regeln.js');
const { laufend } = require('./laufend.js');

const quelle = fs.readFileSync(path.join(__dirname, '..', 'addon', 'ultimate-fenster.js'), 'utf8');
const pause = (ms = 20) => new Promise((f) => setTimeout(f, ms));
const bereit = (s) => ({ v: 1, hub: '1', naechste: 1, heute: s.currentDate, clubId: s.userTeamId, plan: [], abst: 30, bekannt: [], wissen: {}, strafe: {}, rang: { 1: R.rangStart(s, 1), 2: R.rangStart(s, 2) }, rivalen: {}, bilanz: {}, shows: [], extra: {}, rivale: null });

function fenster(career, antwort) {
  const rufe = [], fehler = [];
  let bild = null;
  const wurzel = { querySelectorAll: () => [], replaceChildren: (x) => { bild = x; }, contains: () => false, style: { setProperty() {} }, clientWidth: 1868, clientHeight: 800, scrollTop: 0 };
  const nichts = () => '';
  const w = {
    Intl, console: { error: (...a) => fehler.push(a.map((x) => x.stack || x).join(' ')) }, addEventListener: nichts, localStorage: { getItem: () => null, setItem: nichts }, logoSrc: String,
    ...Object.fromEntries(['render', 'topbarHtml', 'tabInnerHtml', 'compOf', 'previewPitchHtml', 'squadStartingIds', 'nextMatchCardHtml', 'matchPreviewHtml', 'nextUserFixture', 'previewFixture', 'showToast'].map((n) => [n, nichts])),
    isPlayerMode: () => true, tab: 'ultimate', S: { version: '1', career }, I18N: { dir: () => 'ltr' },
    document: { activeElement: null, querySelector: (x) => (x === '.ult' ? wurzel : null) },
    hub: { setDayNote: async ({ day, text }) => { assert.equal(day, 'rlhu'); rufe.push(JSON.parse(text)); return rufe.length > 50 ? new Promise(() => {}) : antwort(w.S, rufe.at(-1)); } },
  };
  w.window = w;
  vm.createContext(w);
  const bausteine = { VOR: '', t: (x) => x, ort: () => 'en', zahl: String, geld: String, reihe: (...a) => a.join(', '), bild: () => null, gesicht: () => null, svg: () => ({ setAttribute: nichts }), sprache: () => 'en', h: (wahl, attr, ...kinder) => ({ wahl, attr: attr || {}, kinder: kinder.flat(Infinity) }) };
  vm.runInContext(`(${quelle})`, w)({ regeln: R, bausteine });
  const alle = (k) => (k && k.kinder ? [k, ...k.kinder.flatMap((x) => alle(x))] : []);
  const text = (k) => (k && k.kinder ? k.kinder.map(text).join(' ') : typeof k === 'string' ? k : '');
  const klick = (name) => { const b = alle(bild).find((k) => k.wahl.startsWith('button') && text(k).includes(name)); assert.ok(b, `button ${name}`); b.attr.onclick(); };
  return { w, rufe, fehler, text: () => text(bild), klick };
}

test('prepares the career once. If the hub knows nothing about it, the tab says so instead of asking again and again', async () => {
  const x = fenster(laufend(), (S) => ({ ok: true, ...S }));
  await pause();
  assert.deepEqual(x.rufe, [{ art: 'start' }]);
  assert.match(x.text(), /could not be shown/);
  x.klick('Try again');
  await pause();
  assert.equal(x.rufe.length, 2);
});

test('a refused action does not block the next career', async () => {
  const s = laufend();
  s.rlhu = bereit(s);
  const x = fenster(s, (S, a) => (a.art === 'start' ? { ok: true, ...S, career: { ...S.career, rlhu: bereit(S.career) } } : { ok: false, error: 'No.' }));
  x.klick('Ask for a scrim');
  await pause();
  assert.equal(x.rufe.length, 1);
  x.w.S = { version: '1', career: laufend() };
  x.w.render();
  await pause();
  assert.deepEqual(x.rufe.map((a) => a.art), ['scrim', 'start']);
  assert.deepEqual(x.fehler, []);
});

test('both pages can be drawn, even if the hub has deleted an opponent', () => {
  const s = laufend();
  s.rlhu = { ...bereit(s), naechste: 2, plan: [{ id: 1, st: 'waiting', angefragt: s.currentDate, meinClub: 12, art: 'show', gegner: [31], partner: null, tag: '2028-03-02', bo: 7, aktionen: {}, chance: 50 }] };
  s.players = s.players.filter((p) => p.id !== 31);
  const x = fenster(s, () => ({ ok: false }));
  assert.match(x.text(), /Ask for a scrim/);
  x.klick('Showmatches');
  x.klick('Poster');
  x.klick('Planner');
  assert.deepEqual(x.fehler, []);
});
