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

function umgebung(t, { replay = true } = {}) {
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
  const rcon = { readConfig: (datei) => ({ password: 'geheim', port: 9002, datei }), send: async (befehle, o) => { gesendet.push([befehle, o]); } };
  const r = erstelle({ fs, path, bakkes: () => bakkes, ziel, root, rcon, zustand: () => s, log: (m) => logs.push(m), takt: (f, ms) => { uhren.push([f, ms]); return { unref() {} }; }, schluessel: () => 'k' });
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
