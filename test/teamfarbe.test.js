'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { aktivieren } = require('../addon/teamfarbe.js');
const { orange } = require('../addon/seiten.js');

const state = { startDate: '2026-10-01', userPlayerId: 19, userTeamId: 34, pendingMatch: null };
const serie = (farbe) => { for (let id = 1; ; id++) if (orange(state, { id }) === (farbe === 'orange')) return { id, homeId: 34, awayId: 7 }; };

// Bildet nach, wie der Hub ein Match aufbaut: erst userSideId, dann die Autos, dann die Datei.
function aufbau(t, farbe, extra = {}) {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'rlhu-'));
  t.after(() => fs.rmSync(ordner, { recursive: true, force: true }));
  const matchDatei = path.join(ordner, 'rlbot_match.json');
  const anstossDatei = path.join(ordner, 'kickoff.json');
  const hubFs = { writeFileSync: fs.writeFileSync, readFileSync: fs.readFileSync };
  const presetTeams = [];
  const engine = { userSideId: () => 34 };
  const presets = { dress: (_l, _p, team) => { presetTeams.push(team); return 'angezogen'; }, onAnotherBody: (_n, _c, team) => ({ team }) };
  const scorebug = { specFor: ({ fx }) => ({ matchId: fx.id, left: 'MIB', right: 'M80' }) };
  const logs = [];
  const hub = { engine, presets, scorebug, fs: hubFs, matchDatei, anstossDatei, log: (m) => logs.push(m), ...extra };
  const fx = serie(farbe);
  const st = { ...state, pendingMatch: fx.id };
  const spiel = () => {
    hub.engine.userSideId(st, fx);
    const cars = [{ type: 'human', team: 0 }, { type: 'rlbot', team: 0, name: 'Sad' }, { type: 'rlbot', team: 1, name: 'Joreuz' }];
    for (const c of cars.slice(1)) hub.presets.dress({}, null, c.team, {});
    const text = JSON.stringify({ map: 'Stadium_P', cars }, null, 1);
    hub.fs.writeFileSync(matchDatei, text);
    return text;
  };
  return { hub, hubFs, fx, st, spiel, presetTeams, logs, matchDatei, anstossDatei, ordner };
}
const teams = (datei) => JSON.parse(fs.readFileSync(datei, 'utf8')).cars.map((c) => c.team);

test('Orange: Datei ist getauscht, der Hub liest sie wie gewohnt', (t) => {
  const a = aufbau(t, 'orange');
  aktivieren(a.hub);
  a.spiel();
  assert.deepEqual(teams(a.matchDatei), [1, 1, 0]);
  assert.deepEqual(a.presetTeams, [1, 0], 'Presets kommen von der Seite, auf der das Auto wirklich spielt');
  const gelesen = JSON.parse(a.hubFs.readFileSync(a.matchDatei, 'utf8'));
  assert.deepEqual(gelesen.cars.map((c) => c.team), [0, 0, 1]);
  assert.equal('ultimateOrange' in gelesen, false);
});

test('Orange bleibt über die ganze Serie, auch wenn der Hub die Datei neu schreibt', (t) => {
  const a = aufbau(t, 'orange');
  aktivieren(a.hub);
  a.spiel();
  for (let spiel = 2; spiel <= 5; spiel++) {
    const spec = JSON.parse(a.hubFs.readFileSync(a.matchDatei, 'utf8'));
    spec.map = 'Karte' + spiel;
    a.hubFs.writeFileSync(a.matchDatei, JSON.stringify(spec, null, 1));
    assert.deepEqual(teams(a.matchDatei), [1, 1, 0]);
  }
});

test('Punktezeile, Autowechsel und Anstoß ziehen mit', (t) => {
  const a = aufbau(t, 'orange');
  aktivieren(a.hub);
  a.spiel();
  assert.deepEqual(a.hub.scorebug.specFor({ state: a.st, fx: a.fx }), { matchId: a.fx.id, left: 'M80', right: 'MIB' });
  assert.deepEqual(a.hub.presets.onAnotherBody('Sad', 23, 0), { team: 1 });
  a.hubFs.writeFileSync(a.anstossDatei, JSON.stringify({ seed: 1, teams: { 1: { lean: 'x' } } }));
  assert.deepEqual(JSON.parse(fs.readFileSync(a.anstossDatei, 'utf8')).teams, { 0: { lean: 'x' } });
});

test('Anstoß im ersten Spiel: Der Hub schreibt ihn, bevor das Match als laufend gilt', (t) => {
  for (const [farbe, soll] of [['orange', { 0: { lean: 'x' } }], ['blau', { 1: { lean: 'x' } }]]) {
    const a = aufbau(t, farbe);
    aktivieren(a.hub);
    a.hub.engine.userSideId({ ...a.st, pendingMatch: null }, a.fx);
    a.hubFs.writeFileSync(a.anstossDatei, JSON.stringify({ seed: 1, teams: { 1: { lean: 'x' } } }));
    assert.deepEqual(JSON.parse(fs.readFileSync(a.anstossDatei, 'utf8')).teams, soll, farbe);
  }
});

test('Blau: alles bleibt Byte für Byte gleich', (t) => {
  const a = aufbau(t, 'blau');
  aktivieren(a.hub);
  const text = a.spiel();
  assert.equal(fs.readFileSync(a.matchDatei, 'utf8'), text);
  assert.deepEqual(a.presetTeams, [0, 1]);
  assert.deepEqual(a.hub.scorebug.specFor({ state: a.st, fx: a.fx }).left, 'MIB');
});

test('Zuschauen bleibt auf Blau', (t) => {
  const a = aufbau(t, 'orange');
  a.fx.spectating = true;
  aktivieren(a.hub);
  const text = a.spiel();
  assert.equal(fs.readFileSync(a.matchDatei, 'utf8'), text);
});

test('Training ohne laufendes Karriere-Match bleibt gleich', (t) => {
  const a = aufbau(t, 'orange');
  a.st.pendingMatch = null;
  aktivieren(a.hub);
  const text = a.spiel();
  assert.equal(fs.readFileSync(a.matchDatei, 'utf8'), text);
});

test('andere Dateien, Buffer und kaputtes JSON gehen unverändert durch', (t) => {
  const a = aufbau(t, 'orange');
  aktivieren(a.hub);
  a.spiel();
  const fremd = path.join(a.ordner, 'save.json');
  const text = JSON.stringify({ cars: [{ type: 'human', team: 0 }] });
  a.hubFs.writeFileSync(fremd, text);
  assert.equal(a.hubFs.readFileSync(fremd, 'utf8'), text);
  a.hubFs.writeFileSync(a.matchDatei, '{kaputt');
  assert.equal(a.hubFs.readFileSync(a.matchDatei, 'utf8'), '{kaputt');
  a.hubFs.writeFileSync(a.matchDatei, Buffer.from('abc'));
  assert.equal(String(a.hubFs.readFileSync(a.matchDatei)), 'abc');
});

test('Groß- und Kleinschreibung im Pfad ist egal', (t) => {
  const a = aufbau(t, 'orange');
  aktivieren({ ...a.hub, matchDatei: a.matchDatei.toUpperCase() });
  a.spiel();
  assert.deepEqual(teams(a.matchDatei), [1, 1, 0]);
});

test('Absturz mitten im Match: Die Datei ist auch ohne Addon gültig', (t) => {
  const a = aufbau(t, 'orange');
  aktivieren(a.hub);
  a.spiel();
  const spec = JSON.parse(fs.readFileSync(a.matchDatei, 'utf8'));
  assert.deepEqual(spec.cars.map((c) => c.name || c.type), ['human', 'Sad', 'Joreuz']);
  const ich = spec.cars.find((c) => c.type === 'human').team;
  assert.deepEqual(spec.cars.filter((c) => c.team === ich).length, 2, 'das eigene Team bleibt zusammen');
});

test('fehlt eine Stelle im Hub, wird nichts umhüllt', (t) => {
  const a = aufbau(t, 'orange', { presets: { onAnotherBody() {} } });
  const vorher = a.hubFs.writeFileSync;
  assert.throws(() => aktivieren(a.hub), /presets\.dress/);
  assert.equal(a.hubFs.writeFileSync, vorher);
});

test('erzwungene Farbe für Testmatches', (t) => {
  const a = aufbau(t, 'blau', { erzwungen: 'orange' });
  aktivieren(a.hub);
  a.spiel();
  assert.deepEqual(teams(a.matchDatei), [1, 1, 0]);
  const b = aufbau(t, 'orange', { erzwungen: 'blau' });
  aktivieren(b.hub);
  b.spiel();
  assert.deepEqual(teams(b.matchDatei), [0, 0, 1]);
});
