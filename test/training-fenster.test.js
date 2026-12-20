'use strict';
// The training in the hub window (W-0023): the tile on the start screen and the training's own menu, with a small stand-in
// for the start screen and the hub's globals.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { fensterTeile } = require('../addon/main.js');
const { El, pause } = require('./dom.js');

const TUER = '<div class="pm"><div class="pm-wrap pm-three"><div class="pm-tiles three">'
  + '<button class="pm-tile pm-door-career" data-action="pre-career"></button><button class="pm-tile pm-door-kick" data-action="pre-kickoff"></button>'
  + '<button class="pm-tile pm-door-world" data-action="pre-worlds"></button></div></div></div>';
const platziert = { s: 11.39, u: 1.03, tests: 0, testErg: [true, false, false], spiele: 3, siege: 1, letzte: [false, false, true], best: 13, startS: 12, aufstiege: 1 };
const offen = (s) => ({ s, u: 3, tests: 3, testErg: [], spiele: 0, siege: 0, letzte: [], best: s, startS: s, aufstiege: 0 });
const ich = (goals) => [{ me: true, bot: false, name: 'MecryTv', goals, shots: 9, saves: 2, score: 1000 }, { me: false, bot: true, name: 'Zephyr', goals: 1 }];
// The real state after the user's three 1v1 test matches: 1v1 placed, 2v2 and 3v3 not yet.
const STAND = {
  v: 1, rl: { '1v1': { rl: 4, stufe: 0 }, '2v2': { rl: 5, stufe: 2 }, '3v3': { rl: 5, stufe: 0 } },
  formate: { '1v1': platziert, '2v2': offen(17), '3v3': offen(15) },
  spiele: [
    { zeit: '2026-12-20T18:21:33.309Z', format: '1v1', tore: [5, 9], b: 12.125, vorher: 12.125, nachher: 11.39, test: true, einstufung: true, spieler: ich(5), key: null },
    { zeit: '2026-12-20T18:12:44.963Z', format: '1v1', tore: [5, 7], b: 13, vorher: 13, nachher: 12.125, test: true, spieler: ich(5), key: null },
    { zeit: '2026-12-20T18:03:52.608Z', format: '1v1', tore: [9, 8], b: 12, vorher: 12, nachher: 13, test: true, spieler: ich(9), key: null },
  ],
};
const NEU = { v: 1, rl: {}, formate: {}, spiele: [] };
const ARENEN = [{ upk: 'Stadium_P', name: 'DFH Stadium', when: null }, { upk: 'Stadium_Night_P', name: 'DFH Stadium', when: 'Night' }];

function oeffne({ sprache = 'de', S = { version: '0.2.0', kickOffAvailable: true }, start } = {}) {
  const app = new El('div'), klicks = [], tasten = [], log = [], gestartet = [], renders = [], aufrufe = [];
  const w = {
    Intl, console: { log: (x) => log.push(x), error: (...a) => { throw new Error(a.join(' ')); } },
    I18N: { getLanguage: () => sprache, localeOf: () => 'de-DE', tl: (x) => x, ordinal: (n) => `${n}.`, dir: () => 'ltr', nationName: String },
    S, logoSrc: String, photoOf: () => null, showToast: (x) => aufrufe.push(['toast', x]),
    preDoorHtml: () => TUER,
    // Like the hub: after a Kick Off match without a pending game, its result screen comes from koAfterHtml.
    render: () => { renders.push(1); const c = w.S && w.S.career; if (c && c.kickoff && c.pendingMatch == null) { app.replaceChildren(); app.html = w.koAfterHtml(); } },
    C: () => w.S.career, koAfterHtml: () => '<div>KO</div>', openFullTime: (id) => aufrufe.push(['openFullTime', id]),
    hub: {
      kickoffStart: start || (async (o) => { gestartet.push(o); return { ok: true, career: { kickoff: true, fixtures: [{ id: 77 }] } }; }),
      kickoffSetup: async () => ({ ok: true, arenas: ARENEN }),
      closeCareer: async () => { aufrufe.push(['closeCareer']); return { ok: true }; },
      getState: async () => ({ version: '0.2.0', career: null }),
    },
    MutationObserver: class { observe() {} }, DOMParser: class { parseFromString() { return { documentElement: new El('svg') }; } },
    document: { body: new El('body'), createElement: (tag) => new El(tag), getElementById: (id) => (id === 'app' ? app : null), querySelector: () => null,
      addEventListener: (k, f) => { if (k === 'click') klicks.push(f); if (k === 'keydown') tasten.push(f); } },
  };
  w.window = w;
  vm.createContext(w);
  const skript = fensterTeile(path.join(__dirname, '..', 'addon'), {}, true).skripte.find((s) => s.includes('__rlhuTraining'));
  assert.ok(skript, 'the training script is part of the window');
  vm.runInContext(skript, w);
  const knoepfe = () => app.alle().filter((e) => e.tag === 'button');
  const knopf = (text, klasse = '') => knoepfe().find((e) => e.textContent.trim() === text && e.className.includes(klasse));
  const klasse = (k) => app.alle().filter((e) => e.className.split(' ').includes(`rlhu-t-${k}`));
  const x = {
    w, app, log, gestartet, renders, aufrufe, knopf, knoepfe, klasse, tuer: () => w.preDoorHtml(),
    klick: () => klicks.forEach((f) => f({ target: { closest: (s) => (s === '[data-rlhu-training]' ? {} : null) } })),
    taste: (key) => tasten.forEach((f) => f({ key, preventDefault() {} })),
    gesendet: () => log.filter((s) => s !== 'rlhu-training:{"art":"laden"}').map((s) => JSON.parse(s.slice('rlhu-training:'.length))),
  };
  return x;
}
const imMenue = (daten = STAND, o) => { const x = oeffne(o); x.w.__rlhuTraining(daten); x.klick(); return x; };

test('no tile before the main process has sent the data, then one between Kick Off and the World Editor', () => {
  const x = oeffne();
  assert.deepEqual(x.log, ['rlhu-training:{"art":"laden"}']);
  assert.equal(x.tuer(), TUER);
  x.w.__rlhuTraining(STAND);
  assert.equal(x.renders.length, 1, 'the start screen is drawn again with the tile');
  const html = x.tuer();
  assert.ok(html.indexOf('pm-door-kick') < html.indexOf('pm-door-training') && html.indexOf('pm-door-training') < html.indexOf('pm-door-world'));
  assert.ok(html.includes('pm-tiles three rlhu-t-vier') && html.includes('>Training<'));
});

test('no tile while the hub offers no Kick Off', () => {
  const x = oeffne({ S: { version: '0.2.0', kickOffAvailable: false } });
  x.w.__rlhuTraining(STAND);
  assert.equal(x.tuer(), TUER);
});

test('the menu: the rail, the week band with three weekly goals, and the placement state of each format', () => {
  const x = imMenue();
  const rail = x.klasse('rail')[0].textContent;
  for (const teil of ['Spielen', 'Leistung', 'Ränge', 'Startrang']) assert.match(rail, new RegExp(teil));
  assert.match(rail, /1v1 .*eingestuft/);
  assert.match(rail, /2v2 .*Testmatch 0\/3/);
  assert.equal(x.klasse('mz').length, 3);
  assert.match(x.klasse('band')[0].textContent, /MecryTv/);
  assert.equal(x.app.alle()[1].attr.lang, 'de', 'the page carries its language');
});

test('a placed format plays normal matches with a stake, an unplaced one its test matches first', () => {
  const x = imMenue();
  const eins = x.klasse('fz')[0].textContent;
  assert.match(eins, /Stammspieler III/);
  assert.match(eins, /39 Punkte · noch 61 bis Spielmacher I/);
  assert.ok(x.knopf('Spielen', 'knopf'));
  assert.equal(x.klasse('einsatz').length, 1);
  assert.match(x.klasse('einsatz')[0].textContent, /\+\d+/);
  const zwei = x.klasse('fz')[1];
  assert.match(zwei.textContent, /Testmatch 0\/3/);
  assert.match(zwei.textContent, /Bots starten auf Kapitän III/);
  zwei.klick();
  assert.ok(x.knopf('Testmatch spielen', 'knopf'));
  assert.ok(!x.knopf('Spielen', 'knopf'));
  assert.equal(x.klasse('einsatz').length, 0, 'no stake during the test matches');
});

test('a fresh start shows the real rank to choose for each format; the rank chosen goes along with the start', async () => {
  const x = imMenue(NEU);
  assert.equal(x.klasse('ein').length, 3);
  x.knopf('Diamant').klick();
  x.knopf('III').klick();
  x.knopf('Testmatch spielen', 'knopf').klick();
  await pause();
  assert.deepEqual(JSON.parse(JSON.stringify(x.gestartet[0].rlhuTraining)), { format: '1v1', rl: { '1v1': { rl: 4, stufe: 2 } } });
});

test('the start rank: choosing Gold II for 2v2 and saving, "Not sure" sends no rank', () => {
  const x = imMenue();
  x.knopf('Startrang').klick();
  assert.equal(x.klasse('ein').length, 3);
  const karte = x.klasse('ein')[1], inKarte = (text) => karte.alle().find((e) => e.tag === 'button' && e.textContent.trim() === text);
  inKarte('Gold').klick();
  x.klasse('ein')[1].alle().find((e) => e.tag === 'button' && e.textContent.trim() === 'II').klick();
  x.klasse('ein')[2].alle().find((e) => e.tag === 'button' && /Weiß ich nicht/.test(e.textContent)).klick();
  x.knopf('Speichern').klick();
  assert.deepEqual(x.gesendet().at(-1), { art: 'einrichten', rl: { '1v1': { rl: 4, stufe: 0 }, '2v2': { rl: 2, stufe: 1 }, '3v3': null } });
});

test('the start rank: a reset only after asking', () => {
  const x = imMenue();
  x.knopf('Startrang').klick();
  const vorher = x.gesendet().length;
  const neu = x.knoepfe().filter((b) => b.textContent.trim() === 'Neu einstufen');
  assert.equal(neu.length, 1, 'only a format with games can be placed again');
  neu[0].klick();
  assert.equal(x.gesendet().length, vorher, 'nothing sent before the answer');
  x.knopf('Ja, neu einstufen').klick();
  assert.deepEqual(x.gesendet().at(-1), { art: 'zuruecksetzen', format: '1v1', rl: { rl: 4, stufe: 0 } });
});

test('outnumbered and outnumbering are shown locked and cannot be started', () => {
  const x = imMenue();
  const zu = x.klasse('zu')[0].textContent;
  assert.match(zu, /1v2 · 1v3 · 2v3/);
  assert.match(zu, /kommen später/);
  assert.ok(!x.knoepfe().some((b) => /1v2|2v1/.test(b.textContent)));
});

test('Play starts the chosen format with the chosen series, length, arena and boost', async () => {
  const x = imMenue();
  await pause();
  x.knopf('Bo3').klick(); x.knopf('10 Min').klick(); x.knopf('Unendlich').klick();
  const wahl = x.app.alle().find((e) => e.tag === 'select');
  wahl.value = 'Stadium_Night_P';
  wahl.hoert.change[0]({ target: wahl });
  x.knopf('Spielen', 'knopf').klick();
  await pause();
  assert.deepEqual(JSON.parse(JSON.stringify(x.gestartet)), [{ rlhuTraining: { format: '1v1', rl: { '1v1': { rl: 4, stufe: 0 } } }, bestOf: 3, matchLength: 'TenMinutes', boost: 'UnlimitedBoost', arena: 'Stadium_Night_P' }]);
  assert.equal(x.w.S.career.fixtures[0].id, 77);
  assert.equal(x.w.lastPlayFixtureId, 77);
});

test('two clicks on Play start one match, a refusal shows the hub reason', async () => {
  let fertig;
  const x = imMenue(STAND, { start: (o) => { x.gestartet.push(o); return new Promise((f) => { fertig = f; }); } });
  x.knopf('Spielen', 'knopf').klick();
  x.knopf('Spielen', 'knopf').klick();
  fertig({ ok: false, error: 'nope' });
  await pause();
  assert.equal(x.gestartet.length, 1);
  assert.deepEqual(x.aufrufe.at(-1), ['toast', 'nope']);
});

test('when the hub draws its screen again, the menu comes back at the same part', () => {
  const x = imMenue();
  x.knopf('Startrang').klick();
  x.app.replaceChildren();
  x.w.render();
  assert.equal(x.klasse('ein').length, 3);
});

test('Esc goes back to the start screen and the menu stays closed', () => {
  const x = imMenue();
  const n = x.renders.length;
  x.taste('Escape');
  assert.equal(x.renders.length, n + 1);
  x.app.replaceChildren();
  x.w.render();
  assert.equal(x.app.kinder.length, 0);
});

test('Arabic: the page carries its language for right-to-left texts', () => {
  const x = imMenue(STAND, { sprache: 'ar' });
  assert.equal(x.app.alle()[1].attr.lang, 'ar');
});

// After a training match: the hub's Kick Off result is replaced by the training's own screen.
const nachMatch = (daten, fx = { id: 77, kickoff: true, rlhuTraining: { format: '1v1' }, played: true, homeWins: 0, awayWins: 1 }, o) => {
  const x = oeffne(o);
  x.w.__rlhuTraining(daten);
  x.w.S = { version: '0.2.0', career: { kickoff: true, pendingMatch: null, fixtures: [fx] } };
  x.w.render();
  return x;
};
const mitFx = (d, fx = 77) => ({ ...d, spiele: [{ ...d.spiele[0], fx }, ...d.spiele.slice(1)] });

test('after the third test match: the placement reveal instead of Kick Off\'s result', () => {
  const x = nachMatch(mitFx(STAND));
  assert.notEqual(x.app.html, '<div>KO</div>');
  const text = x.app.textContent;
  assert.match(text, /Einstufung abgeschlossen/);
  assert.match(text, /Stammspieler III/);
  assert.match(text, /5 : 9/);
  assert.equal(x.klasse('mleiter').length, 1);
  x.w.openFullTime(77);
  assert.ok(!x.aufrufe.some(([a]) => a === 'openFullTime'), 'no Kick Off match facts over our screen');
});

test('after a normal match: old and new rank and the points it moved', () => {
  const d = mitFx({ ...STAND, spiele: [{ zeit: new Date().toISOString(), format: '1v1', tore: [3, 1], sieg: true, bestOf: 1, b: 11.7, vorher: 11.39, nachher: 11.78, test: false, spieler: ich(3), key: null }, ...STAND.spiele] });
  const x = nachMatch(d);
  assert.match(x.app.textContent, /\+39/);
  assert.match(x.app.textContent, /Stammspieler III/);
});

test('a Kick Off match keeps the hub\'s own result and match facts', () => {
  const x = nachMatch(STAND, { id: 5, kickoff: true, played: true });
  assert.equal(x.app.html, '<div>KO</div>');
  x.w.openFullTime(5);
  assert.deepEqual(x.aufrufe.at(-1), ['openFullTime', 5]);
});

test('a last entry that is not this match: still a way back, nothing thrown', () => {
  const d = { ...STAND, spiele: [{ zeit: new Date().toISOString(), format: '1v1', abgebrochen: true, key: null }, ...STAND.spiele] };
  const x = nachMatch(d);
  assert.ok(x.knopf('Zum Training'));
});

test('after the match: Again starts the same format once, Back to training leaves Kick Off and opens the menu', async () => {
  const x = nachMatch(mitFx(STAND));
  x.knopf('1v1 spielen').klick();
  x.knopf('1v1 spielen') && x.knopf('1v1 spielen').klick();
  await pause();
  assert.equal(x.gestartet.length, 1);
  assert.equal(x.gestartet[0].rlhuTraining.format, '1v1');
  const y = nachMatch(mitFx(STAND));
  y.knopf('Zum Training').klick();
  await pause();
  assert.ok(y.aufrufe.some(([a]) => a === 'closeCareer'));
  assert.equal(y.klasse('rail').length, 1);
});

// Performance and ranks.
const MIT_ABZ = { ...STAND, abzeichen: { eingestuft: '2026-12-20T18:21:33.309Z', hattrick: '2026-12-20T18:03:52.608Z' } };

test('performance: tabs per format with the uneven ones locked, six figures, the badges', () => {
  const x = imMenue(MIT_ABZ);
  x.knopf('Leistung').klick();
  for (const tab of ['Alle', '1v1', '2v2', '3v3']) assert.ok(x.knopf(tab, 'tab'), tab);
  assert.ok(!x.knopf('Unterzahl', 'tab') && /Unterzahl/.test(x.klasse('tabs')[0].textContent), 'outnumbered shows, locked');
  assert.equal(x.klasse('kpi').length, 6);
  assert.match(x.klasse('kpis')[0].textContent, /33 %/);
  assert.equal(x.klasse('ab').length, 12);
  assert.equal(x.klasse('ab').filter((e) => !e.className.includes('rlhu-t-aus')).length, 2);
  assert.match(x.klasse('kurve')[0].textContent, /Format/, 'all formats: a hint instead of a curve');
  x.knopf('1v1', 'tab').klick();
  assert.equal(x.klasse('kurve')[0].alle().filter((e) => e.tag === 'svg').length >= 1, true);
  assert.match(x.klasse('rangbox')[0].textContent, /Stammspieler III/);
  assert.match(x.klasse('spiele')[0].textContent, /5 : 9/);
});

test('ranks: the eight crests of the squad path and where the player stands', () => {
  const x = imMenue();
  x.knopf('Ränge').klick();
  const stufen = x.klasse('st');
  assert.equal(stufen.length, 8);
  assert.deepEqual(stufen.map((e) => e.kinder.find((k) => k.tag === 'b').textContent), ['Neuling', 'Anwärter', 'Talent', 'Stammspieler', 'Spielmacher', 'Kapitän', 'Profi', 'Ikone']);
  assert.match(stufen[3].textContent, /Du · 1v1/);
  assert.match(stufen[3].textContent, /Platin/);
});

// Final review fixes.
test('final #1: an interrupted training series keeps the hub\'s own screen with Carry on', () => {
  const x = nachMatch(mitFx(STAND), { id: 77, kickoff: true, rlhuTraining: { format: '1v1' }, played: false, games: [[1, 0]], homeWins: 1, awayWins: 0 });
  assert.equal(x.app.html, '<div>KO</div>');
});

test('final #2: a reset sends the rank chosen on the page', () => {
  const x = imMenue();
  x.knopf('Startrang').klick();
  x.klasse('ein')[0].alle().find((e) => e.tag === 'button' && e.textContent.trim() === 'Gold').klick();
  x.knoepfe().find((b) => b.textContent.trim() === 'Neu einstufen').klick();
  x.knopf('Ja, neu einstufen').klick();
  assert.deepEqual(x.gesendet().at(-1), { art: 'zuruecksetzen', format: '1v1', rl: { rl: 2, stufe: 0 } });
});

test('final #6: after a test match that does not end the placement, only the test result shows, no rank and no points', () => {
  const d = { ...STAND, formate: { ...STAND.formate, '2v2': { ...STAND.formate['2v2'], s: 17.4, tests: 2, testErg: [true], spiele: 1 } },
    spiele: [{ zeit: new Date().toISOString(), format: '2v2', tore: [3, 2], sieg: true, bestOf: 1, b: 17, vorher: 17, nachher: 17.4, test: true, spieler: ich(2), key: null, fx: 77 }, ...STAND.spiele] };
  const x = nachMatch(d, { id: 77, kickoff: true, rlhuTraining: { format: '2v2' }, played: true });
  assert.match(x.app.textContent, /Testmatch 1\/3/);
  assert.ok(!/\+\d/.test(x.app.textContent), 'no points during the placement');
  assert.ok(!/Kapitän/.test(x.klasse('p')[0].textContent), 'no rank before the placement');
});

test('final #11: a broken entry never breaks the hub\'s render, the error is logged', () => {
  const d = { ...STAND, spiele: [{ zeit: new Date().toISOString(), format: '1v1', tore: [1, 0], test: false, spieler: [], key: null, fx: 77 }, ...STAND.spiele] };
  const x = oeffne(), fehler = [];
  x.w.console.error = (...a) => fehler.push(a);
  x.w.__rlhuTraining(d);
  x.w.S = { version: '0.2.0', career: { kickoff: true, pendingMatch: null, fixtures: [{ id: 77, kickoff: true, rlhuTraining: { format: '1v1' }, played: true }] } };
  assert.doesNotThrow(() => x.w.render());
  assert.equal(fehler.length, 1);
});
