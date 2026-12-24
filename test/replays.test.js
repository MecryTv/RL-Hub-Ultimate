'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { erstelle, auswerten } = require('../addon/replays.js');

// A recorded match as the plugin writes it: 10 samples per second, me (index 0) and one bot against two.
function aufnahme({ sekunden = 60, tore = [] } = {}) {
  const t = [], ball = [], autos = [];
  for (let i = 0; i < sekunden * 10; i++) {
    t.push(+(i / 10 + 2).toFixed(2));
    // The ball spends the first half in the half of orange (y > 0), then in the half of blue.
    const y = i < sekunden * 5 ? 2000 : -2000;
    ball.push([0, y, i % 50 === 0 ? 400 : 93]);
    autos.push([[100, y * 1.5, i % 10 === 0 ? 350 : 17, 80, 100 - (i % 100)], [0, -4000, 17, 40, 33], [0, 3000, 17, 60, 50], i === 300 ? null : [0, 4000, 17, 30, 70]]);
  }
  return {
    v: 1, token: 'k-1-1', plugin: '1.0.0', karte: 'Stadium_P', fertig: true, hz: 10, stand: [1, 1], verlaengerung: false,
    spieler: [{ name: 'Ich', team: 0, bot: false, ich: true }, { name: 'Mit', team: 0, bot: true, ich: false }, { name: 'G1', team: 1, bot: true, ich: false }, { name: 'G2', team: 1, bot: true, ich: false }],
    t, s: t, uhr: t.map((x) => 300 - Math.floor(x)), ball, autos,
    beruehrungen: [[10, 1], [11, 0], [40, 2]],
    tore: tore.length ? tore : [{ t: 11.5, uhr: 289, team: 0, schuetze: 0, vorlage: 1, kmh: 112, hoehe: 400 }, { t: 41, uhr: 259, team: 1, schuetze: 2, vorlage: -1, kmh: 70, hoehe: 93 }],
    demos: [[31.9, 0, 3]],
  };
}

test('the evaluation has what the pages need, and stays small', () => {
  const k = auswerten(aufnahme());
  assert.equal(k.v, 1);
  assert.equal(k.ich, 0);
  assert.deepEqual(k.stand, [1, 1]);
  assert.equal(Math.round(k.dauer), 60);
  const [ich, mit] = k.spieler;
  assert.deepEqual([ich.name, ich.tore, ich.vorlagen, ich.beruehrungen, ich.demos], ['Ich', 1, 0, 1, 1]);
  assert.deepEqual([mit.tore, mit.vorlagen], [0, 1]);
  assert.equal(ich.kmh, 80);
  assert.equal(ich.ueberschall, 100, 'from 79 km/h on');
  assert.equal(ich.luft, 10, 'every tenth sample above 3 m');
  assert.ok(ich.boostMin > 400 && ich.boostMin < 700, `boost used per minute: ${ich.boostMin}`);
  assert.deepEqual(ich.zonen, [50, 0, 50], 'defence, middle, attack in per cent');
  assert.equal(k.druck.length, 30);
  assert.ok(k.druck[0] === 100 && k.druck.at(-1) === -100, 'first in their half, then in ours');
  assert.equal(k.waerme.length, 10);
  assert.equal(k.waerme[0].length, 16);
  assert.ok(k.waerme.flat().every((n) => Number.isInteger(n) && n >= 0 && n <= 9));
  assert.deepEqual(k.tore.map((g) => [g.t, g.team, g.schuetze, g.vorlage, g.luft]), [[11.5, 0, 0, 1, true], [41, 1, 2, -1, false]]);
  assert.ok(k.szenen.some((s) => s.art === 'tor' && s.spieler === 0 && s.luft), 'my goal from the air is a scene');
  assert.ok(k.szenen.some((s) => s.art === 'demo' && s.spieler === 0));
  assert.ok(JSON.stringify(k).length < 4000, `${JSON.stringify(k).length} characters`);
});

test('a recording without me (a match I only watched) has no "me", no heat map, and the pressure of blue', () => {
  const d = aufnahme();
  d.spieler[0].ich = false;
  const k = auswerten(d);
  assert.equal(k.ich, null);
  assert.equal(k.waerme, null);
  assert.ok(k.spieler.every((s) => !s.ich));
  assert.equal(k.druck[0], 100);
});

test('an empty recording gives zeros, not errors', () => {
  const k = auswerten({ ...aufnahme(), t: [], s: [], uhr: [], ball: [], autos: [], beruehrungen: [], tore: [], demos: [] });
  assert.equal(k.dauer, 0);
  assert.deepEqual(k.druck, new Array(30).fill(0));
  assert.ok(k.spieler.every((s) => s.kmh === 0 && s.boostMin === 0));
  assert.equal(JSON.stringify(k).includes('null,'), false, 'no NaN turned into null');
});

test('orange sees the field from its own goal too', () => {
  const d = aufnahme();
  d.spieler[0].team = 1; d.spieler[2].team = 0;
  const k = auswerten(d);
  assert.deepEqual(k.spieler[0].zonen, [50, 0, 50]);
  assert.ok(k.druck[0] === -100 && k.druck.at(-1) === 100);
});

test('a save on the line is found', () => {
  const d = aufnahme();
  // The ball flies at our goal, I touch it at 20.0 s, then it goes back.
  for (let i = 0; i < 6; i++) d.ball[178 + i] = [0, -3800 - i * 200, 93];
  for (let i = 0; i < 4; i++) d.ball[184 + i] = [0, -4600 + i * 300, 93];
  d.beruehrungen.push([20.0, 0]);
  const k = auswerten(d);
  assert.ok(k.szenen.some((s) => s.art === 'rettung' && s.spieler === 0 && Math.abs(s.t - 20) < 0.2), JSON.stringify(k.szenen));
});

function umgebung(t, { replay = true, dateien = fs, spiel = null, warte = setTimeout, senden = null } = {}) {
  const wurzel = fs.mkdtempSync(path.join(os.tmpdir(), 'rlhu-replays-'));
  t.after(() => fs.rmSync(wurzel, { recursive: true, force: true }));
  const bakkes = path.join(wurzel, 'bakkes'), quelle = path.join(bakkes, 'data', 'ultimatereplays'), ziel = path.join(wurzel, 'ultimate'), root = path.join(wurzel, 'RL Career Replays');
  fs.mkdirSync(quelle, { recursive: true });
  fs.mkdirSync(path.join(bakkes, 'cfg'), { recursive: true });
  fs.writeFileSync(path.join(bakkes, 'cfg', 'config.cfg'), 'rcon_password "geheim"\nrcon_port "9002"\n');
  const fx = { id: 7, homeId: 1, awayId: 2, games: [{ homeGoals: 1, awayGoals: 1, ...(replay && { replay: 'Karriere\\2028-02-22 A vs B - Game 1.replay' }) }] };
  if (replay) { fs.mkdirSync(path.join(root, 'Karriere'), { recursive: true }); fs.writeFileSync(path.join(root, 'Karriere', '2028-02-22 A vs B - Game 1.replay'), 'x'); }
  const s = { currentDate: '2028-02-22', fixtures: [fx, { id: 8, games: [] }], career: {}, rlhu: {} };
  const gesendet = [], logs = [], uhren = [];
  const rcon = { readConfig: (datei) => ({ password: 'geheim', port: 9002, datei }), send: async (befehle, o) => { gesendet.push([befehle, o]); if (senden) await senden(gesendet.length); } };
  const r = erstelle({ fs: dateien, path, spiel, warte, bakkes: () => bakkes, ziel, root, rcon, zustand: () => s, log: (m) => logs.push(m), takt: (f, ms) => { uhren.push([f, ms]); return { unref() {} }; }, schluessel: () => 'k' });
  return { r, s, fx, quelle, ziel, root, gesendet, logs, uhren, bakkes };
}

test('the hub arms its plugin, Ultimate arms ours right after it, with career, game and number', (t) => {
  const u = umgebung(t);
  const raus = u.r.befehle(u.s, ['rcon_refresh_allowed', 'rlcareer_replay_name "A vs B"', 'rlcareer_arm 7 size=2', 'rlcareer_start_match 1']);
  assert.deepEqual(raus, ['rcon_refresh_allowed', 'rlcareer_replay_name "A vs B"', 'rlcareer_arm 7 size=2', 'ultimatereplays_arm k-7-2', 'rlcareer_start_match 1']);
  assert.equal(u.s.rlhu.replays.schluessel, 'k');
  assert.deepEqual(u.r.befehle(u.s, ['rlcareer_disarm']), ['rlcareer_disarm', 'ultimatereplays_arm -']);
  assert.deepEqual(u.r.befehle(u.s, ['rlcareer_arm 99']), ['rlcareer_arm 99'], 'unknown game');
  assert.deepEqual(u.r.befehle({ fixtures: u.s.fixtures }, ['rlcareer_arm 7']), ['rlcareer_arm 7'], 'a career without Ultimate');
  assert.equal(u.r.befehle(u.s, null), null);
});

test('after the match the recording is collected, evaluated and noted in the career', (t) => {
  const u = umgebung(t);
  u.r.befehle(u.s, ['rlcareer_arm 7']);
  assert.equal(u.uhren.length, 1);
  const [schauen, ms] = u.uhren[0];
  assert.equal(ms, 10000);
  schauen();
  assert.equal(u.s.rlhu.replays.spiele['7-2'], undefined, 'nothing there yet');
  fs.writeFileSync(path.join(u.quelle, 'k-7-2.json'), JSON.stringify(aufnahme()));
  fs.writeFileSync(path.join(u.quelle, 'anders-3-1.json'), '{}');
  schauen();
  const e = u.s.rlhu.replays.spiele['7-2'];
  assert.equal(e.am, '2028-02-22');
  assert.equal(e.kurz.spieler[0].name, 'Ich');
  assert.ok(fs.existsSync(path.join(u.ziel, 'k', '7-2.json')));
  assert.equal(fs.existsSync(path.join(u.quelle, 'k-7-2.json')), false, 'moved, not copied');
  assert.ok(fs.existsSync(path.join(u.quelle, 'anders-3-1.json')), 'files of other careers stay');
});

test('a recording that was moved but not saved with the career is noted again at start', (t) => {
  const u = umgebung(t);
  fs.mkdirSync(path.join(u.ziel, 'k'), { recursive: true });
  fs.writeFileSync(path.join(u.ziel, 'k', '7-1.json'), JSON.stringify(aufnahme()));
  fs.writeFileSync(path.join(u.quelle, 'k-8-1.json'), JSON.stringify(aufnahme()));
  u.s.rlhu.replays = { schluessel: 'k', spiele: {} };
  u.r.einsammeln(u.s);
  assert.deepEqual(Object.keys(u.s.rlhu.replays.spiele).sort(), ['7-1', '8-1']);
});

test('a broken recording is put aside instead of being read again and again', (t) => {
  const u = umgebung(t);
  u.s.rlhu.replays = { schluessel: 'k', spiele: {} };
  fs.writeFileSync(path.join(u.quelle, 'k-7-1.json'), '{"v":1,');
  u.r.einsammeln(u.s);
  assert.deepEqual(u.s.rlhu.replays.spiele, {});
  assert.ok(fs.existsSync(path.join(u.ziel, 'k', 'kaputt', '7-1.json')));
  assert.match(u.logs.join(), /7-1/);
});

test('watch in game: the replay of that game opens a few seconds before the moment', (t) => {
  const u = umgebung(t);
  assert.deepEqual(u.r.abspielen(u.s, { fx: 7, spiel: 1, t: 43.2 }), { ok: true });
  const [befehle, o] = u.gesendet[0];
  assert.deepEqual(befehle, ['rcon_refresh_allowed', `ultimatereplays_play "${path.join(u.root, 'Karriere', '2028-02-22 A vs B - Game 1.replay').replace(/\\/g, '/')}" 38.2`]);
  assert.deepEqual([o.password, o.port], ['geheim', 9002]);
  assert.equal(o.datei, path.join(u.bakkes, 'cfg', 'config.cfg'));
  assert.deepEqual(u.r.abspielen(u.s, { fx: 7, spiel: 1, t: 2 }), { ok: true });
  assert.match(u.gesendet[1][0][1], / 0$/, 'not before the start');
});

test('watch in game says why it cannot', (t) => {
  const u = umgebung(t, { replay: false });
  assert.deepEqual(u.r.abspielen(u.s, { fx: 7, spiel: 1, t: 10 }), { ok: false, error: 'There is no replay of this game.' });
  assert.deepEqual(u.r.abspielen(u.s, { fx: 7, spiel: 3, t: 10 }), { ok: false, error: 'There is no replay of this game.' });
  const v = umgebung(t);
  fs.rmSync(path.join(v.root, 'Karriere', '2028-02-22 A vs B - Game 1.replay'));
  assert.deepEqual(v.r.abspielen(v.s, { fx: 7, spiel: 1, t: 10 }), { ok: false, error: 'The replay file is no longer there.' });
  const w = umgebung(t);
  w.s.career.pendingMatch = 7;
  assert.deepEqual(w.r.abspielen(w.s, { fx: 7, spiel: 1, t: 10 }), { ok: false, error: 'Possible after your match' });
  assert.deepEqual(w.gesendet, []);
});

test('the entry keeps the series and the game, also after Ultimate took its match out of the hub list', (t) => {
  const u = umgebung(t);
  Object.assign(u.s, { season: 2, userTeamId: 1, userPlayerId: 11, players: [{ id: 11, rating: 84 }], events: [{ id: 5, name: 'Open 4' }] });
  Object.assign(u.fx, { date: '2028-02-22', stage: 'final', eventId: 5, bestOf: 5, homeWins: 1, awayWins: 0 });
  u.fx.games[0].homeLines = [{ id: 11, name: 'Ich', goals: 1, assists: 0, saves: 2, shots: 4, points: 420 }];
  u.fx.games[0].awayLines = [{ id: 21, name: 'G1', goals: 1, assists: 0, saves: 1, shots: 2, points: 300 }];
  u.s.rlhu.replays = { schluessel: 'k', spiele: {} };
  fs.writeFileSync(path.join(u.quelle, 'k-7-1.json'), JSON.stringify(aufnahme()));
  u.r.einsammeln(u.s);
  const e = u.s.rlhu.replays.spiele['7-1'];
  assert.deepEqual([e.saison, e.wertung], [2, 84]);
  assert.deepEqual(e.fx, { id: 7, date: '2028-02-22', stage: 'final', event: 'Open 4', bestOf: 5, wir: 1, gegner: 2, siege: [1, 0], rlhu: null });
  assert.deepEqual(e.spiel.tore, [1, 1]);
  assert.equal(e.spiel.replay, 'Karriere\\2028-02-22 A vs B - Game 1.replay');
  assert.deepEqual(e.spiel.zeilen.map((z) => [z.id, z.wir, z.points]), [[11, true, 420], [21, false, 300]]);
  assert.ok(u.s.rlhu.replays.platz.mb >= 0 && u.s.rlhu.replays.platz.anzahl === 1);
  u.s.fixtures = [];
  u.r.festhalten(u.s);
  assert.equal(u.s.rlhu.replays.spiele['7-1'].fx.event, 'Open 4', 'stays when the fixture is gone');
  assert.deepEqual(u.r.abspielen(u.s, { fx: 7, spiel: 1, t: 20 }), { ok: true });
});

test('a star marks the whole series, a second click takes it away', (t) => {
  const u = umgebung(t);
  u.s.rlhu.replays = { schluessel: 'k', spiele: { '7-1': { kurz: {} }, '7-2': { kurz: {} }, '8-1': { kurz: {} } } };
  assert.deepEqual(u.r.stern(u.s, { fx: 7 }), { ok: true });
  assert.deepEqual(Object.values(u.s.rlhu.replays.spiele).map((e) => !!e.stern), [true, true, false]);
  u.r.stern(u.s, { fx: 7 });
  assert.equal(u.s.rlhu.replays.spiele['7-1'].stern, false);
  assert.equal(u.r.stern(u.s, { fx: 99 }).ok, false);
});

test('clean-up removes old recordings and their replays, keeps what is protected and the evaluation', (t) => {
  const u = umgebung(t);
  u.s.season = 4;
  u.s.rlhu.rivalenListe = [30];
  const datei = (key) => { fs.mkdirSync(path.join(u.ziel, 'k'), { recursive: true }); fs.writeFileSync(path.join(u.ziel, 'k', `${key}.json`), 'x'); };
  const replay = (name) => { fs.writeFileSync(path.join(u.root, 'Karriere', name), 'r'); return `Karriere\\${name}`; };
  const e = (saison, extra = {}) => ({ kurz: { ich: 0 }, saison, fx: { id: 1, stage: 'group' }, spiel: { replay: replay(`${saison}-${Object.keys(extra).join('')}.replay`), zeilen: [] }, ...extra });
  u.s.rlhu.replays = { schluessel: 'k', spiele: {
    '1-1': e(1), '2-1': e(2), '3-1': e(3), '4-1': e(1, { stern: true }), '5-1': { ...e(1), fx: { id: 5, stage: 'grand_final' } },
    '6-1': { ...e(1), spiel: { replay: null, zeilen: [{ id: 30, wir: false }] } },
  } };
  for (const key of Object.keys(u.s.rlhu.replays.spiele)) datei(key);
  assert.deepEqual(u.r.wegDamit(u.s).map(([k]) => k), ['1-1', '2-1'], 'two seasons: 1 and 2 go, 3 stays');
  assert.deepEqual(u.r.aufraeumen(u.s), { ok: true, n: 2 });
  const sp = u.s.rlhu.replays.spiele;
  assert.deepEqual([sp['1-1'].weg, sp['1-1'].spiel.replay, sp['1-1'].kurz], [true, null, { ich: 0 }]);
  assert.equal(fs.existsSync(path.join(u.ziel, 'k', '1-1.json')), false);
  assert.equal(fs.existsSync(path.join(u.root, 'Karriere', '1-.replay')), false);
  assert.ok(fs.existsSync(path.join(u.root, 'Karriere', '3-.replay')));
  assert.deepEqual(u.r.regeln(u.s, { nach: 1, fav: false }), { ok: true });
  assert.deepEqual(u.r.wegDamit(u.s).map(([k]) => k), ['3-1', '4-1']);
  assert.equal(u.r.regeln(u.s, { nach: 5 }).ok, false);
  assert.equal(u.r.regeln(u.s, { fremd: true }).ok, false);
  assert.deepEqual(u.r.regeln(u.s, { nach: 0 }), { ok: true });
  assert.deepEqual(u.r.wegDamit(u.s), [], 'never');
});

test('a star on a series keeps all of its games, also those recorded after the click', (t) => {
  const u = umgebung(t);
  u.s.season = 4;
  u.s.rlhu.replays = { schluessel: 'k', spiele: { '7-1': { kurz: {}, saison: 1, stern: true }, '7-2': { kurz: {}, saison: 1 }, '8-1': { kurz: {}, saison: 1 } } };
  assert.deepEqual(u.r.wegDamit(u.s).map(([k]) => k), ['8-1']);
});

test('a recording collected again keeps its star and its goal of the month', (t) => {
  const u = umgebung(t);
  u.s.rlhu.replays = { schluessel: 'k', spiele: { '7-1': { kurz: {}, stern: true, tdm: '2028-01' } } };
  fs.writeFileSync(path.join(u.quelle, 'k-7-1.json'), JSON.stringify(aufnahme()));
  u.r.einsammeln(u.s);
  const e = u.s.rlhu.replays.spiele['7-1'];
  assert.deepEqual([e.stern, e.tdm, e.kurz.v], [true, '2028-01', 1]);
});

test('a recording that cannot be moved right now does not stop the others', (t) => {
  const fehler = (code) => () => { throw Object.assign(new Error(code), { code }); };
  const dateien = { ...fs, renameSync: (a, b) => (/k-7-1/.test(a) ? fehler('EPERM')() : fs.renameSync(a, b)), unlinkSync: (a) => (/k-7-1/.test(a) ? fehler('EBUSY')() : fs.unlinkSync(a)) };
  const u = umgebung(t, { dateien });
  u.s.rlhu.replays = { schluessel: 'k', spiele: {} };
  fs.writeFileSync(path.join(u.quelle, 'k-7-1.json'), JSON.stringify(aufnahme()));
  fs.writeFileSync(path.join(u.quelle, 'k-8-1.json'), JSON.stringify(aufnahme()));
  u.r.einsammeln(u.s);
  assert.ok(u.s.rlhu.replays.spiele['8-1'], 'the next one is collected');
  assert.ok(u.s.rlhu.replays.spiele['8-1'].fx, 'and noted with its series');
  assert.ok(fs.existsSync(path.join(u.quelle, 'k-7-1.json')), 'the busy one waits for the next try');
  assert.match(u.logs.join(), /7-1/);
});

test('odd values from the window: no endless time, no inherited rule names', (t) => {
  const u = umgebung(t);
  u.s.rlhu.replays = { schluessel: 'k', spiele: {} };
  for (const zeit of ['1e999', 1e21, -5, 'x']) {
    u.gesendet.length = 0;
    u.r.abspielen(u.s, { fx: 7, spiel: 1, t: zeit });
    const ab = Number(u.gesendet[0][0][1].split(' ').at(-1));
    assert.ok(Number.isFinite(ab) && ab >= 0 && ab <= 7200, `${zeit} gives ${ab}`);
  }
  for (const k of ['constructor', 'toString', '__proto__']) assert.equal(u.r.regeln(u.s, JSON.parse(`{"${k}":true}`)).ok, false, k);
});

test('clean-up runs by itself once at the start of a new season', (t) => {
  const u = umgebung(t);
  u.s.season = 2;
  u.s.rlhu.replays = { schluessel: 'k', spiele: { '1-1': { kurz: {}, saison: 0, spiel: { replay: null } } } };
  assert.equal(u.r.saisonwechsel(u.s), false, 'the first time it only notes the season');
  u.s.season = 3;
  assert.equal(u.r.saisonwechsel(u.s), true);
  assert.equal(u.s.rlhu.replays.spiele['1-1'].weg, true);
  assert.equal(u.r.saisonwechsel(u.s), false);
});

test('highlights: the best scenes of the season go to the plugin as a list, with plain text and only replays that are there', (t) => {
  const u = umgebung(t);
  u.s.season = 2;
  u.s.teams = [{ id: 2, name: 'Aztrø FC' }];
  const e = (fx, zeit, replay) => ({ kurz: { v: 1, ich: 0, spieler: [{ name: 'Ich', team: 0, ich: true }], tore: [], szenen: [{ art: 'tor', t: zeit, spieler: 0, luft: true, kmh: 119, wert: 5 }] },
    fx: { id: fx, date: '2028-02-22', stage: 'final', wir: 1, gegner: 2, siege: [3, 1] }, saison: 2, spiel: { tore: [1, 0], replay, zeilen: [] } });
  u.s.rlhu.replays = { schluessel: 'k', spiele: { '7-1': e(7, 43.2, 'Karriere\\2028-02-22 A vs B - Game 1.replay'), '8-1': e(8, 10, 'Karriere\\weg.replay') } };
  assert.deepEqual(u.r.highlights(u.s), { ok: true, n: 1 });
  const reel = JSON.parse(fs.readFileSync(path.join(u.quelle, 'reel.json'), 'utf8'));
  assert.deepEqual(reel, { v: 1, szenen: [{ datei: path.join(u.root, 'Karriere', '2028-02-22 A vs B - Game 1.replay').replace(/\\/g, '/'), ab: 38.2, bis: 46.2, zeile1: 'HIGHLIGHTS SEASON 2  1/1', zeile2: 'Aerial goal vs Aztro FC  119 km/h' }] });
  assert.deepEqual(u.gesendet.at(-1)[0], ['rcon_refresh_allowed', 'ultimatereplays_reel']);
  u.s.career.pendingMatch = 1;
  assert.equal(u.r.highlights(u.s).ok, false, 'not during a match');
  u.s.career.pendingMatch = null;
  fs.rmSync(path.join(u.root, 'Karriere', '2028-02-22 A vs B - Game 1.replay'));
  assert.equal(u.r.highlights(u.s).error, 'There is no replay of these scenes anymore.');
});

test('watch in game by the game clock: five seconds before the goal on the clock, the replay time only as a start', (t) => {
  const u = umgebung(t);
  u.s.rlhu.replays = { schluessel: 'k', spiele: { '7-1': { kurz: { ich: 0, tore: [{ t: 43.2, uhr: 250 }, { t: 90, uhr: 0 }], szenen: [{ t: 60, uhr: 222 }], verlaengerung: false } } } };
  const pfad = path.join(u.root, 'Karriere', '2028-02-22 A vs B - Game 1.replay').replace(/\\/g, '/');
  const befehl = (zeit) => { u.gesendet.length = 0; u.r.abspielen(u.s, { fx: 7, spiel: 1, t: zeit }); return u.gesendet[0][0][1]; };
  assert.equal(befehl(43.2), `ultimatereplays_play "${pfad}" 45 255`);
  assert.equal(befehl(60), `ultimatereplays_play "${pfad}" 73 227`, 'a scene knows its clock too');
  assert.equal(befehl(0), `ultimatereplays_play "${pfad}" 0`, 'from the start');
  u.s.rlhu.replays.spiele['7-1'].kurz.verlaengerung = true;
  assert.equal(befehl(90), `ultimatereplays_play "${pfad}" 85`, 'the goal in overtime: the clock counts up there, the recorded time has to do');
});

test('watch in game when the game is closed: it is started, the command waits for BakkesMod and tries again', async (t) => {
  const spaeter = [], gestartet = [];
  const u = umgebung(t, { spiel: { laeuft: () => false, starten: () => { gestartet.push(1); return null; } }, warte: (f, ms) => spaeter.push([f, ms]), senden: (n) => { if (n === 1) throw Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:9002'), { code: 'ECONNREFUSED' }); } });
  u.s.rlhu.replays = { schluessel: 'k', spiele: {} };
  assert.deepEqual(u.r.abspielen(u.s, { fx: 7, spiel: 1, t: 43.2 }), { ok: true });
  assert.deepEqual([gestartet.length, u.s.rlhu.replays.startet, u.gesendet.length, spaeter.length, spaeter[0][1]], [1, true, 0, 1, 20000], 'first the game, then the command');
  spaeter.shift()[0]();
  await new Promise((fertig) => setImmediate(fertig));
  assert.deepEqual([u.gesendet.length, spaeter.length, spaeter[0][1]], [1, 1, 3000], 'BakkesMod is not there yet: again in three seconds');
  spaeter.shift()[0]();
  await new Promise((fertig) => setImmediate(fertig));
  assert.deepEqual([u.gesendet.length, spaeter.length, u.logs], [2, 0, []]);
  const nein = umgebung(t, { spiel: { laeuft: () => false, starten: () => 'Start Steam first.' } });
  nein.s.rlhu.replays = { schluessel: 'k', spiele: {} };
  assert.deepEqual(nein.r.abspielen(nein.s, { fx: 7, spiel: 1, t: 43.2 }), { ok: false, error: 'Start Steam first.' });
  const laeuft = umgebung(t, { spiel: { laeuft: () => true, starten: () => assert.fail('it runs') } });
  laeuft.s.rlhu.replays = { schluessel: 'k', spiele: {} };
  laeuft.r.abspielen(laeuft.s, { fx: 7, spiel: 1, t: 43.2 });
  assert.deepEqual([laeuft.gesendet.length, laeuft.s.rlhu.replays.startet], [1, false]);
});

test('the training opens its own replays the same way, without a career', (t) => {
  const u = umgebung(t), datei = 'Karriere\\2028-02-22 A vs B - Game 1.replay';
  assert.deepEqual(u.r.zeigen(datei, null, 43.2), { ok: true, startet: false });
  assert.deepEqual(u.gesendet[0][0], ['rcon_refresh_allowed', `ultimatereplays_play "${path.join(u.root, datei.replace('\\', path.sep)).replace(/\\/g, '/')}" 38.2`]);
  assert.deepEqual(u.r.zeigen('..\\..\\x.replay', null, 1), { ok: false, error: 'There is no replay of this game.' });
  assert.deepEqual(u.r.zeigen(undefined, null, 1), { ok: false, error: 'There is no replay of this game.' });
  assert.deepEqual(u.r.zeigen('Karriere\\weg.replay', null, 1), { ok: false, error: 'The replay file is no longer there.' });
});

test('a ten minute game: a moment of its first five minutes opens there, not at five minutes left', (t) => {
  const u = umgebung(t), datei = 'Karriere\\2028-02-22 A vs B - Game 1.replay';
  const zeit = (sek, uhr) => { u.gesendet.length = 0; u.r.zeigen(datei, { kurz: { tore: [{ t: sek, uhr }], szenen: [] } }, sek); return u.gesendet[0][0][1].split(' ').slice(-2).map(Number); };
  assert.deepEqual(zeit(52, 550), [45, 555]);
  assert.deepEqual(zeit(2, 599), [0, 600], 'never before the kickoff');
  assert.deepEqual(zeit(500, 110), [185, 115], 'later on it starts early and the clock leads the way');
});

test('watch in game while the game is being closed after a series: it waits until it is gone, then starts it anew', async (t) => {
  const spaeter = [], gestartet = [];
  let zu = true, da = true;
  const u = umgebung(t, { spiel: { schliesst: () => zu, laeuft: () => da, starten: () => { gestartet.push(1); return null; } }, warte: (f, ms) => spaeter.push([f, ms]) }), datei = 'Karriere\\2028-02-22 A vs B - Game 1.replay';
  assert.deepEqual(u.r.zeigen(datei, null, 43.2), { ok: true, startet: true }, 'the page says that the game starts');
  assert.deepEqual([u.gesendet.length, gestartet.length, spaeter.length], [0, 0, 1], 'nothing goes into the closing game');
  spaeter.shift()[0]();
  assert.deepEqual([u.gesendet.length, gestartet.length, spaeter.length], [0, 0, 1], 'still closing');
  assert.deepEqual(u.r.zeigen(datei, null, 10), { ok: true, startet: true });
  zu = da = false;
  spaeter.splice(0).forEach(([f]) => f());
  assert.equal(gestartet.length, 1, 'two clicks start it once');
  assert.equal(spaeter[0][1], 20000);
  spaeter.shift()[0]();
  assert.match(u.gesendet[0][0][1], / 5$/, 'the newer click counts');
});

test('the game cannot be started after waiting: the log says why', (t) => {
  const spaeter = [];
  let zu = true;
  const u = umgebung(t, { spiel: { schliesst: () => zu, laeuft: () => false, starten: () => 'Start Steam first.' }, warte: (f) => spaeter.push(f) });
  u.r.zeigen('Karriere\\2028-02-22 A vs B - Game 1.replay', null, 1);
  zu = false;
  spaeter.shift()();
  assert.match(u.logs.join(), /Start Steam first/);
});
