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
  assert.equal(x.klasse('ab').length, 16);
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

// ---- Challenges and calendar (W-0025 to W-0029) ----
const W_ = require('../addon/training-werte.js'), A_ = require('../addon/training-auswertung.js'), M_ = require('../addon/training-mehr.js')(A_);
const heute = new Date(), vorTagen = (n) => new Date(heute.getFullYear(), heute.getMonth(), heute.getDate() - n, 12);
const eintrag = (rest) => ({ zeit: new Date().toISOString(), format: '1v1', tore: [3, 1], sieg: true, bestOf: 1, b: 11.7, vorher: 11.39, nachher: 11.78, test: false, spieler: ich(3), key: null, ...rest });
const inMehr = (daten = STAND, o) => { const x = imMenue(daten, o); x.knopf('Herausforderungen').klick(); return x; };
const karte_ = (x, k) => x.app.alle().find((e) => e.className.includes(`rlhu-t-mk-${k}`));
const inKarte = (el, text) => el.alle().find((e) => e.tag === 'button' && e.textContent.trim() === text);
const gleich = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);

test('challenges: five cards for a placed format, the others cannot be chosen; without a placement a way to the test matches', () => {
  const x = inMehr();
  assert.equal(x.klasse('mk').length, 5);
  assert.ok(x.knopf('1v1', 'tab') && !x.knopf('2v2', 'tab'), 'only the placed format is a button');
  const leer = inMehr({ ...STAND, formate: { ...STAND.formate, '1v1': offen(12) } });
  assert.equal(leer.klasse('mk').length, 0);
  assert.match(leer.app.textContent, /Testmatches/);
  leer.knopf('Zu den Testmatches').klick();
  assert.equal(leer.klasse('detail').length, 1);
});

test('the cup: starting one asks the main process, the bracket shows eight teams and plays the round, giving up asks first', async () => {
  const x = inMehr();
  inKarte(karte_(x, 'cup'), 'Cup starten').klick();
  gleich(x.gesendet().at(-1), { art: 'cup', format: '1v1' });
  const cup = M_.cupNeu('1v1', () => 0.4), d = { ...STAND, cup, pokale: [{ zeit: '2026-12-20T18:00:00Z', format: '1v1' }] };
  x.w.__rlhuTraining(d);
  assert.equal(x.klasse('bt').filter((e) => !e.className.includes('rlhu-t-frei')).length, 8);
  assert.match(x.app.textContent, new RegExp(W_.TEAMS[M_.cupGegner(cup)].name));
  x.knopf('Viertelfinale spielen').klick();
  await pause();
  assert.equal(x.gestartet[0].rlhuTraining.art, 'cup');
  const y = inMehr(d);
  inKarte(karte_(y, 'cup'), 'Zum Turnierbaum').klick();
  const n = y.gesendet().length;
  y.knopf('Cup aufgeben').klick();
  assert.equal(y.gesendet().length, n);
  y.knopf('Ja, aufgeben').klick();
  gleich(y.gesendet().at(-1), { art: 'cupEnde' });
});

test('Esc on the cup page goes back to the challenges first', () => {
  const x = inMehr({ ...STAND, cup: M_.cupNeu('1v1', () => 0.4) });
  inKarte(karte_(x, 'cup'), 'Zum Turnierbaum').klick();
  assert.equal(x.klasse('mk').length, 0);
  x.taste('Escape');
  assert.equal(x.klasse('mk').length, 5);
});

test('a session: choose the focus, play the four steps, read the evaluation', async () => {
  const x = inMehr();
  inKarte(karte_(x, 'einheit'), 'Einheit planen').klick();
  assert.equal(x.klasse('schritt').length, 4);
  assert.ok(!x.knoepfe().some((b) => /Zusammenspiel/.test(b.textContent)), 'no teamplay in 1v1');
  x.knoepfe().find((b) => /Abschluss/.test(b.textContent)).klick();
  x.knopf('Einheit starten').klick();
  gleich(x.gesendet().at(-1), { art: 'einheit', format: '1v1', schwerpunkt: 'abschluss' });
  const s = (rest) => ({ tore: [3, 1], sieg: true, vorher: 11, nachher: 11.2, tor: 3, paraden: 1, ...rest });
  x.w.__rlhuTraining({ ...STAND, einheit: { format: '1v1', schwerpunkt: 'abschluss', spiele: [s(), s({ ziel: true })], fertig: false } });
  x.knopf('Match 3 spielen').klick();
  await pause();
  assert.equal(x.gestartet[0].rlhuTraining.art, 'einheit');
  const y = inMehr({ ...STAND, einheit: { format: '1v1', schwerpunkt: 'abschluss', spiele: [s(), s({ ziel: true, vorher: 11.2 }), s({ ziel: false, tore: [1, 2], sieg: false, vorher: 11.2, nachher: 11.1 }), s({ vorher: 11.1, nachher: 11.3 })], fertig: true } });
  inKarte(karte_(y, 'einheit'), 'Zur Auswertung').klick();
  const text = y.app.textContent;
  assert.match(text, /1 von 2/);
  assert.match(text, /\+30/, 'from 11 to 11.3');
  y.knopf('Nächste Einheit planen').klick();
  assert.ok(y.knopf('Einheit starten'));
});

test('0.8.0 review: the points of a session are those of its own matches, others in between do not count', () => {
  const s = (vorher, nachher) => ({ tore: [3, 1], sieg: true, vorher, nachher, tor: 3, paraden: 1 });
  const x = inMehr({ ...STAND, einheit: { format: '1v1', schwerpunkt: 'abschluss', spiele: [s(11, 11.2), s(9, 9.2), s(9.2, 9.4), s(9.4, 9.6)], fertig: true } });
  inKarte(karte_(x, 'einheit'), 'Zur Auswertung').klick();
  assert.match(x.app.textContent, /\+80/);
});

test('0.8.0 review: a new cup from the page of the last one has its format', () => {
  const d = { ...STAND, formate: { ...STAND.formate, '2v2': platziert }, cup: M_.cupNeu('2v2', () => 0.4) };
  M_.nachMatch(d, { art: 'cup', format: '2v2', sieg: false, zeit: '2026-12-24T12:00:00Z' }, { partien: [0, 2], zufall: () => 0.4 });
  const x = inMehr(d);
  inKarte(karte_(x, 'cup'), 'Letzter Cup').klick();
  x.knopf('Neuen Cup starten').klick();
  gleich(x.gesendet().at(-1), { art: 'cup', format: '2v2' });
});

test('0.8.0 review: a double click does not give up a cup, and the question is gone after a match', async () => {
  const x = inMehr({ ...STAND, cup: M_.cupNeu('1v1', () => 0.4) });
  inKarte(karte_(x, 'cup'), 'Zum Turnierbaum').klick();
  x.knopf('Cup aufgeben').klick();
  const n = x.gesendet().length;
  for (const f of x.knopf('Ja, aufgeben').hoert.click) f({ detail: 2 });
  assert.equal(x.gesendet().length, n);
  x.knopf('Viertelfinale spielen').klick();
  await pause();
  x.w.__rlhuTraining({ ...STAND, cup: M_.cupNeu('1v1', () => 0.4) });
  x.klick();
  x.knopf('Herausforderungen').klick();
  inKarte(karte_(x, 'cup'), 'Zum Turnierbaum').klick();
  assert.ok(x.knopf('Cup aufgeben'), 'asks again');
});

test('exam, earlier self and handicap: open or closed with the reason', async () => {
  const zeit = heute.toISOString();
  const x = inMehr({ ...STAND, spiele: [eintrag({ zeit, art: 'pruefung', ohneRang: true, nachher: 11.39 }), ...STAND.spiele], tage: { [A_.tag(vorTagen(2))]: { n: 1, s: 1, r: { '1v1': 11 } } } });
  assert.match(karte_(x, 'pruefung').textContent, /bestanden/);
  assert.equal(karte_(x, 'pruefung').alle().filter((e) => e.tag === 'button').length, 0);
  assert.match(karte_(x, 'frueher').textContent, /Ab /);
  inKarte(karte_(x, 'handicap'), 'Match spielen').klick();
  await pause();
  assert.equal(x.gestartet[0].rlhuTraining.art, 'handicap');
  const y = inMehr({ ...STAND, spiele: [], tage: { [A_.tag(vorTagen(9))]: { n: 1, s: 1, r: { '1v1': 8.5 } } } });
  assert.match(karte_(y, 'frueher').textContent, /vor 9 Tagen/);
  assert.match(karte_(y, 'frueher').textContent, /Talent III/);
  inKarte(karte_(y, 'pruefung'), 'Prüfung spielen').klick();
  await pause();
  assert.equal(y.gestartet[0].rlhuTraining.art, 'pruefung');
});

test('after a special match: its own result and the next step', async () => {
  const nach = (rest, dazu) => nachMatch(mitFx({ ...STAND, spiele: [eintrag(rest), ...STAND.spiele], ...dazu }), { id: 77, kickoff: true, rlhuTraining: { format: '1v1', art: rest.art }, played: true });
  const cup = M_.cupNeu('1v1', () => 0.4), davor = M_.cupGegner(cup), d = { cup, formate: {}, spiele: [] };
  M_.nachMatch(d, eintrag({ art: 'cup' }), { zufall: () => 0.4 });
  const c = nach({ art: 'cup', gegner: davor, bestOf: 3 }, { cup });
  assert.match(c.klasse('ergebnis')[0].textContent, new RegExp(W_.TEAMS[davor].name));
  c.knopf('Halbfinale spielen').klick();
  await pause();
  assert.equal(c.gestartet[0].rlhuTraining.art, 'cup');
  const p = nach({ art: 'pruefung', ohneRang: true, tore: [1, 4], sieg: false, nachher: 11.39 }, {});
  assert.match(p.app.textContent, /Prüfung nicht bestanden/);
  assert.match(p.app.textContent, /Dein Rang bleibt/);
  assert.ok(!/[+−]\d/.test(p.klasse('p')[0].textContent), 'no points');
  const h = nach({ art: 'handicap', tore: [2, 1] }, {});
  assert.match(h.app.textContent, /Handicap verpasst/);
  h.knopf('Zu den Herausforderungen').klick();
  await pause();
  assert.equal(h.klasse('mk').length, 5);
});

test('the lists name the kind of a match and show no points where the rank stayed', () => {
  const x = imMenue({ ...STAND, spiele: [eintrag({ art: 'pruefung', ohneRang: true, nachher: 11.39 }), ...STAND.spiele] });
  const zeile = x.klasse('lm')[0].alle().filter((e) => e.tag === 'tr')[1];
  assert.match(zeile.textContent, /Wochenprüfung/);
  assert.ok(!/Stammspieler III/.test(zeile.kinder.at(-1).textContent));
});

test('the calendar: this month with its training days, streak and review; back to the first month, not into the future', () => {
  const tage = { [A_.tag(vorTagen(0))]: { n: 2, s: 1, r: { '1v1': 11.4 }, e: 1 }, [A_.tag(vorTagen(1))]: { n: 1, s: 1, r: { '1v1': 11 } }, [A_.tag(new Date(heute.getFullYear(), heute.getMonth() - 1, 1))]: { n: 5, s: 5, r: { '1v1': 10 } } };
  const x = imMenue({ ...STAND, tage });
  x.knopf('Kalender').klick();
  const n = new Date(heute.getFullYear(), heute.getMonth() + 1, 0).getDate();
  assert.equal(x.klasse('tag').length, n);
  assert.equal(x.klasse('heute').length, 1);
  assert.match(x.klasse('tagserie')[0].textContent, /2/);
  const pfeil = (richtung) => x.app.alle().find((e) => e.attr['data-monat'] === richtung);
  assert.equal(pfeil('vor').attr.disabled, '');
  pfeil('zurueck').klick();
  assert.match(x.klasse('kal-r')[0].textContent, /5/);
  assert.equal(pfeil('zurueck').attr.disabled, '', 'nothing before the first month');
  pfeil('vor').klick();
  assert.equal(x.klasse('heute').length, 1);
});

test('the new pages open in every language without an error', () => {
  for (const sprache of ['en', 'es', 'pt', 'fr', 'ar']) {
    const x = imMenue({ ...STAND, cup: M_.cupNeu('1v1'), einheit: M_.einheitNeu('1v1', 'abwehr') }, { sprache }), rail = () => x.klasse('ri');
    rail()[1].klick();
    assert.equal(x.klasse('mk').length, 5, sprache);
    rail()[3].klick();
    assert.ok(x.klasse('tag').length >= 28, sprache);
  }
});

// ---- Recordings (W-0030) ----
const figur = (rest) => ({ tore: 0, vorlagen: 0, demos: 0, beruehrungen: 40, kmh: 50, ueberschall: 8, luft: 6, boostMin: 300, zonen: [50, 30, 20], ...rest });
const KURZ = { v: 1, ich: 0, start: 2, stand: [2, 1], verlaengerung: false, fertig: true, dauer: 300, spieler: [figur({ name: 'MecryTv', team: 0, ich: true, beruehrungen: 61, zonen: [30, 25, 45] }), figur({ name: 'Zephyr', team: 1 }), figur({ name: 'Vapor', team: 1, beruehrungen: 50 })],
  tore: [{ t: 12, uhr: 290, team: 0, schuetze: 0, vorlage: -1, kmh: 100, hoehe: 90, luft: false, weg: [] }, { t: 200, uhr: 110, team: 1, schuetze: 1, vorlage: -1, kmh: 80, hoehe: 400, luft: true, weg: [] }], druck: Array(30).fill(20), waerme: Array.from({ length: 10 }, () => Array(16).fill(3)),
  szenen: [{ art: 'tor', t: 12, uhr: 290, spieler: 0, luft: false, kmh: 100, wert: 3.5, bahn: [[0, 0], [100, 100]] }, { art: 'rettung', t: 90, uhr: 220, spieler: 0, wert: 2, bahn: [[0, 0]] }] };
const mitBericht = (rest) => ({ zeit: '2026-12-24T12:00:00Z', format: '1v1', tore: [2, 1], sieg: true, bestOf: 3, b: 11.7, vorher: 11.3, nachher: 11.39, test: false, spieler: ich(2), key: 'k1', fx: 77,
  aufnahmen: [{ n: 1, kurz: KURZ, replay: 'Kick Off/A.replay' }, { n: 2, kurz: { ...KURZ, fertig: false } }], werte: {}, ...rest });
const inLeistung = (d, o) => { const x = imMenue(d, o); x.knopf('Leistung').klick(); return x; };

test('a recorded match opens its report from the list: goals, figures against the bots, field and scenes', () => {
  const x = inLeistung({ ...STAND, spiele: [mitBericht(), ...STAND.spiele] });
  assert.equal(x.knoepfe().filter((b) => b.textContent.trim() === 'Bericht').length, 1, 'only the match with a recording');
  x.knopf('Bericht').klick();
  assert.equal(x.klasse('leist').length, 0);
  assert.equal(x.klasse('tor').length, 2);
  const zeile = x.app.alle().find((e) => e.className.includes('rlhu-t-vg') && /Ballkontakte/.test(e.textContent));
  assert.match(zeile.textContent, /61/); assert.match(zeile.textContent, /45/, 'the average of both bots');
  assert.equal(x.klasse('sz').length, 2);
  x.klasse('pl')[0].klick();
  gleich(x.gesendet().at(-1), { art: 'zeigen', key: 'k1', n: 1, t: 12 });
  x.klasse('sz')[1].klick();
  gleich(x.gesendet().at(-1), { art: 'zeigen', key: 'k1', n: 1, t: 90 });
  x.knopf('Ganzes Spiel ansehen').klick();
  gleich(x.gesendet().at(-1), { art: 'zeigen', key: 'k1', n: 1, t: 0 });
});

test('the second game of a series, without a replay and left before its end', () => {
  const x = inLeistung({ ...STAND, spiele: [mitBericht(), ...STAND.spiele] });
  x.knopf('Bericht').klick();
  x.knoepfe().find((b) => /^Spiel 2/.test(b.textContent.trim())).klick();
  assert.ok(x.klasse('pl').every((b) => b.attr.disabled === ''));
  assert.ok(!x.knopf('Ganzes Spiel ansehen'));
  assert.match(x.app.textContent, /kein Replay/);
  assert.match(x.app.textContent, /Aufnahme endet dort/);
});

test('back from the report: Escape and the button lead to the performance page, another page forgets it', () => {
  const x = inLeistung({ ...STAND, spiele: [mitBericht(), ...STAND.spiele] });
  x.knopf('Bericht').klick();
  x.taste('Escape');
  assert.equal(x.klasse('leist').length, 1);
  x.knopf('Bericht').klick();
  x.knopf('Zur Leistung').klick();
  assert.equal(x.klasse('leist').length, 1);
  x.knopf('Bericht').klick();
  x.knopf('Kalender').klick();
  x.knopf('Leistung').klick();
  assert.equal(x.klasse('leist').length, 1);
  x.knopf('Bericht').klick();
  x.w.__rlhuTraining(STAND);
  assert.equal(x.klasse('leist').length, 1, 'its report is gone meanwhile');
});

test('the result screen links to the report once the recording has arrived', async () => {
  const x = oeffne();
  x.w.__rlhuTraining({ ...STAND, spiele: [mitBericht({ aufnahmen: undefined }), ...STAND.spiele] });
  x.w.S = { career: { kickoff: true, pendingMatch: null, fixtures: [{ id: 77, kickoff: true, played: true, rlhuTraining: { format: '1v1' }, homeWins: 2, awayWins: 1 }] } };
  x.w.render();
  assert.ok(!x.knopf('Matchbericht'));
  x.w.__rlhuTraining({ ...STAND, spiele: [mitBericht(), ...STAND.spiele] });
  x.knopf('Matchbericht').klick();
  await pause();
  assert.ok(x.aufrufe.some(([a]) => a === 'closeCareer'));
  assert.equal(x.klasse('tor').length, 2);
});

test('the play profile: a hint before five recorded games, then the radar with its strongest and weakest side', () => {
  const seite = { vorn: 30, ball: 60, boost: 300, luft: 0 }, linien = { ich: { tore: 3, schuesse: 6, paraden: 2, vorlagen: 0, fuer: 3, gegen: 2 }, bots: { tore: 2, schuesse: 8, paraden: 1, vorlagen: 0, fuer: 2, gegen: 3 } };
  const e = mitBericht({ aufnahmen: undefined, werte: { 1: { ich: seite, bots: { vorn: 20, ball: 40, boost: 400, luft: 0 } } }, linien });
  const x = inLeistung({ ...STAND, spiele: [e, e] });
  assert.match(x.klasse('profil')[0].textContent, /nach 5 aufgenommenen Spielen.*2/);
  const y = inLeistung({ ...STAND, spiele: [e, e, e, e, e] });
  const p = y.klasse('profil')[0];
  assert.match(p.textContent, /Am stärksten: Abschluss\. Am schwächsten: Boost\./);
  assert.ok(p.alle().some((q) => q.tag === 'svg'));
});

test('the answer to "watch in game" is a toast, once', () => {
  const x = imMenue({ ...STAND, meldung: { text: 'The replay opens in Rocket League.' } });
  gleich(x.aufrufe, [['toast', 'Das Replay öffnet sich in Rocket League.']]);
  x.knopf('Leistung').klick();
  assert.equal(x.aufrufe.length, 1);
});

test('the answer to "watch in game" leaves the open report as it is, so it does not jump to its top', () => {
  const x = inLeistung({ ...STAND, spiele: [mitBericht(), ...STAND.spiele] });
  x.knopf('Bericht').klick();
  const tor = x.klasse('tor')[0];
  x.w.__rlhuTraining({ ...STAND, spiele: [mitBericht(), ...STAND.spiele], meldung: { text: 'The replay opens in Rocket League.' } });
  assert.equal(x.aufrufe.at(-1)[0], 'toast');
  assert.equal(x.klasse('tor')[0], tor, 'the same page');
});
