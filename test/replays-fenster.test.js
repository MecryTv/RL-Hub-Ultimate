'use strict';
// Profile → Replays with a small stand-in for the page: the tab is there with recordings, every sub page draws, and the buttons send their actions.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { fensterTeile } = require('../addon/main.js');
const { start } = require('./umgebung.js');
const { ICH, MEIN } = require('./laufend.js');
const { El, pause } = require('./dom.js');

const spieler = (name, team, ich = false) => ({ name, team, bot: !ich, ich, tore: ich ? 1 : 0, vorlagen: 0, beruehrungen: 12, demos: 0, kmh: 66, ueberschall: 25, luft: 9, boostMin: 380, zonen: [30, 30, 40] });
function eintrag(fx, n, extra = {}) {
  return {
    kurz: { v: 1, ich: 0, start: 2, dauer: 300, stand: [2, 1], fertig: true, spieler: [spieler('Ich', 0, true), spieler('Mit', 0), spieler('Gegner', 1), spieler('Zwei', 1)],
      tore: [{ t: 45, uhr: 257, team: 0, schuetze: 0, vorlage: 1, kmh: 110, luft: true, weg: [] }, { t: 50, uhr: 252, team: 1, schuetze: 2, vorlage: -1, kmh: 80, luft: false, weg: [0] }],
      druck: new Array(30).fill(20), waerme: [], szenen: [{ art: 'tor', t: 45, spieler: 0, luft: true, kmh: 110, wert: 4.5, bahn: [[0, 0], [2000, 100]] }] },
    fx: { id: fx, date: '2028-02-20', stage: 'final', event: 'Open 4', bestOf: 5, wir: MEIN, gegner: 10, siege: [3, 1] }, saison: 2, wertung: 80,
    spiel: { tore: [2, 1], replay: 'Karriere\\a.replay', zeilen: [{ id: ICH, name: 'Ich', wir: true, goals: 1, assists: 0, saves: 1, shots: 3, points: 450 }] }, ...extra,
  };
}

async function oeffne(replays) {
  const x = start((s) => { Object.assign(s.players.find((p) => p.id === ICH), { season: { games: 4, goals: 3, shots: 12 } }); s.season = 2; });
  x.tu({ art: 'start' });
  if (replays) x.s.rlhu.replays = replays;
  const fehler = [], hinweise = [], klicks = [], gesendet = [], body = new El('body'), kopf = new El('div');
  const w = {
    Intl, console: { error: (...a) => fehler.push(a.map((e) => e.stack || e).join(' ')) }, innerWidth: 1920, innerHeight: 1080, addEventListener() {}, removeEventListener() {}, setInterval() {}, clearInterval() {},
    S: { version: '0.2.0', career: structuredClone(x.s), starters: [ICH, 5, 6], social: null, saveId: 'a', logoLums: {} }, logoSrc: String, photoOf: () => null, render() {}, showToast: (m, art) => (art === 'error' ? fehler : hinweise).push(`toast ${m}`),
    I18N: { getLanguage: () => 'de', localeOf: () => 'de-DE', tl: (t) => t, ordinal: (n) => `${n}.`, dir: () => 'ltr', nationName: String },
    hub: { getSeasonHistory: async (n) => x.s.seasonHistory.find((s) => s.season === n), setDayNote: async (a) => { gesendet.push(JSON.parse(a.text)); return { ok: true, career: w.S.career }; } },
    MutationObserver: class { observe() {} }, DOMParser: class { parseFromString() { return { documentElement: new El('svg') }; } },
    document: { body, get activeElement() { return El.fokus; }, createElement: (tag) => new El(tag), getElementById: () => new El('div'), querySelector: () => kopf, addEventListener: (k, f) => { if (k === 'click') klicks.push(f); } },
  };
  w.window = w;
  vm.createContext(w);
  const skripte = fensterTeile(path.join(__dirname, '..', 'addon'), {}, true).skripte;
  for (const s of skripte.filter((s) => s.includes('__rlhuProfil') || s.includes('__rlhuReplays'))) vm.runInContext(s, w);
  klicks.forEach((f) => f({ target: { closest: () => kopf } }));
  await pause();
  const fenster = body.kinder[0], reiter = fenster.alle().filter((k) => k.attr.role === 'tab');
  const knopf = (klasse) => fenster.alle().filter((e) => e.tag === 'button' && e.className.split(' ').includes(`rlhu-r-${klasse}`));
  return { fehler, hinweise, fenster, reiter, gesendet, knopf, text: () => fenster.textContent };
}

test('with recordings the profile has a fourth tab, and every sub page draws', async () => {
  const p = await oeffne({ schluessel: 'k', spiele: { '7-1': eintrag(7, 1), '7-2': eintrag(7, 2), '8-1': eintrag(8, 1, { fx: { ...eintrag(8, 1).fx, id: 8, stage: 'scrim', event: null } }) }, platz: { mb: 3.4, anzahl: 3 } });
  assert.deepEqual(p.reiter.map((r) => r.textContent), ['Ich', 'Team', 'Titel', 'Replays']);
  p.reiter[3].klick();
  await pause();
  assert.match(p.text(), /Open 4, Finale/);
  assert.match(p.text(), /Dein Trainer sagt/);
  assert.match(p.text(), /Aufräumen\s+3 MB/, 'the sub pages and the clean-up sit in the tab bar');
  const unter = p.fenster.alle().find((e) => e.className === 'rlhu-r-unter').children;
  assert.deepEqual(unter.map((b) => b.textContent), ['Games', 'Formkurve', 'Rivalen-Akte', 'Saisonrückblick', 'Rekorde']);
  for (const b of [...unter].reverse()) { b.klick(); await pause(); }
  assert.deepEqual(p.fehler, []);
});

test('the best goal of the running month has a golden ring, a decided one says so', async () => {
  const tore = (p) => p.fenster.alle().filter((e) => e.className.split(' ').includes('rlhu-r-tor'));
  const ring = (p) => tore(p).map((e) => e.className.split(' ').includes('rlhu-r-gold'));
  // February 2028 is running: the air goal at 45 s in a final is the best of the month so far.
  let p = await oeffne({ schluessel: 'k', spiele: { '7-1': eintrag(7, 1) } });
  p.reiter[3].klick();
  await pause();
  assert.deepEqual(ring(p), [true, false]);
  assert.match(p.text(), /Kandidat für das Tor des Monats/);
  // A month that is over: only its winner keeps the ring.
  const alt = eintrag(8, 1, { fx: { ...eintrag(8, 1).fx, id: 8, date: '2028-01-12' } });
  p = await oeffne({ schluessel: 'k', spiele: { '8-1': alt }, tdm: [{ monat: '2028-01', key: '8-1', t: 50 }] });
  p.reiter[3].klick();
  await pause();
  assert.deepEqual(ring(p), [false, true]);
  assert.match(p.text(), /Tor des Monats/);
  assert.doesNotMatch(p.text(), /Kandidat/);
  p = await oeffne({ schluessel: 'k', spiele: { '8-1': alt } });
  p.reiter[3].klick();
  await pause();
  assert.deepEqual(ring(p), [false, false]);
  assert.deepEqual(p.fehler, []);
});

test('the buttons send their actions: watch a goal, star, clean-up rules', async () => {
  const p = await oeffne({ schluessel: 'k', spiele: { '7-1': eintrag(7, 1) }, platz: { mb: 1, anzahl: 1 } });
  p.reiter[3].klick();
  await pause();
  p.knopf('pl')[0].klick();
  await pause();
  p.knopf('stern')[0].klick();
  await pause();
  p.knopf('auf')[0].klick();
  await pause();
  const nie = p.fenster.alle().find((e) => e.className === 'rlhu-r-seg').children[2];
  nie.klick();
  await pause();
  assert.deepEqual(p.gesendet.filter((a) => a.art !== 'replay-holen'), [{ art: 'replay', fx: 7, spiel: 1, t: 45 }, { art: 'replay-stern', fx: 7 }, { art: 'replay-regeln', regeln: { nach: 0 } }]);
  assert.equal(p.gesendet.filter((a) => a.art === 'replay-holen').length, 1, 'new recordings are fetched once when the page opens');
  assert.equal(p.hinweise.length, 1, 'after watch in game a hint where it opens');
  assert.deepEqual(p.fehler, []);
});

test('without recordings the tab explains where they come from', async () => {
  const p = await oeffne({ schluessel: 'k', spiele: {} });
  p.reiter[3].klick();
  await pause();
  assert.match(p.text(), /Noch keine Replays/);
  assert.match(p.text(), /Easy Anti-Cheat/);
});
