'use strict';
// What new recordings bring (W-0018 to W-0022): duo connection, homework, records and scouting, with a small career.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const PK = require('../addon/presse.js')(R);
const { erstelle } = require('../addon/replays-ablauf.js');
const { start } = require('./umgebung.js');

const ICH = 1, PARTNER = 6, MEIN = 10, GEGNER = 20;
const spieler = (name, team, werte = {}) => ({ name, team, bot: name !== 'Ich', ich: name === 'Ich', tore: 0, vorlagen: 0, beruehrungen: 20, demos: 0, kmh: 60, ueberschall: 20, luft: 8, boostMin: 400, zonen: [30, 40, 30], ...werte });
// One recorded game of mine, 2v2, against GEGNER.
function spiel({ date, stage = 'group', ich = {}, tore = [], saves = 1 }) {
  return {
    kurz: { v: 1, ich: 0, spieler: [spieler('Ich', 0, ich), spieler('Mit', 0), spieler('Vatira', 1), spieler('Atow.', 1)], tore, druck: [], szenen: [], dauer: 300 },
    fx: { id: Number(date.replace(/-/g, '')), date, stage, event: 'Open 4', bestOf: 5, wir: MEIN, gegner: GEGNER, siege: [3, 1] }, saison: 2,
    spiel: { tore: [1, 0], replay: null, zeilen: [{ id: ICH, name: 'Ich', wir: true, goals: 1, assists: 0, saves, shots: 3, points: 400 }, { id: PARTNER, name: 'Mit', wir: true, goals: 0, assists: 1, saves: 0, shots: 1, points: 300 }] },
  };
}
function karriere(spiele = {}, extra = {}) {
  const state = {
    currentDate: '2028-02-21', season: 2, userTeamId: MEIN, userPlayerId: ICH, trust: 50, fixtures: [],
    players: [{ id: ICH, name: 'Ich', teamId: MEIN, career: { goals: 40 }, season: { goals: 10 } }, { id: PARTNER, name: 'Mit', teamId: MEIN }],
    teams: [{ id: MEIN, name: 'MIBR' }, { id: GEGNER, name: 'M80' }],
    rlhu: { replays: { schluessel: 'k', spiele, extras: 1 } }, ...extra,
  };
  const posts = [], xp = [];
  const a = erstelle({ R, post: (s, titel, ...saetze) => posts.push([titel.text, ...saetze.filter(Boolean).map((x) => x.text)]), satz: (text, werte) => ({ text, werte }), grantXp: (s, n) => xp.push(n) });
  return { state, rl: state.rlhu, posts, xp, a, neu: (key, e) => { state.rlhu.replays.spiele[key] = e; a.aufnahmen(state, state.rlhu); } };
}

test('duo connection: goals set up for each other add chemistry once per recording, at most three', () => {
  const tore = [{ t: 10, team: 0, schuetze: 1, vorlage: 0 }, { t: 20, team: 0, schuetze: 0, vorlage: 1 }, { t: 30, team: 0, schuetze: 1, vorlage: 0 }, { t: 40, team: 0, schuetze: 1, vorlage: 0 }];
  const x = karriere();
  x.neu('7-1', spiel({ date: '2028-02-21', tore }));
  assert.deepEqual([x.rl.chemie[PARTNER].vb, x.rl.chemie[PARTNER].c], [[3, 1], 3]);
  x.a.aufnahmen(x.state, x.rl);
  assert.equal(x.rl.chemie[PARTNER].c, 3, 'a recording counts once');
});

test('a save from before this version takes its recordings as they are, without messages', () => {
  const x = karriere({ '7-1': spiel({ date: '2028-02-01', tore: [{ t: 10, team: 0, schuetze: 1, vorlage: 0, kmh: 150 }], ich: { luft: 1 } }) });
  delete x.rl.replays.extras;
  x.a.aufnahmen(x.state, x.rl);
  assert.deepEqual([x.posts, x.rl.chemie, x.rl.hausaufgabe, x.rl.replays.extras, x.rl.replays.spiele['7-1'].verarbeitet], [[], undefined, undefined, 1, true]);
});

test('homework: from the first weakness, done after three games of the week that meet it', () => {
  const x = karriere();
  x.neu('1-1', spiel({ date: '2028-02-21', ich: { luft: 2 } }));
  assert.deepEqual(x.rl.hausaufgabe, { uebung: 'rings', von: '1-1', woche: '2028-02-21', bis: '2028-02-27', spiele: [] });
  assert.deepEqual(x.posts.at(-1).slice(0, 2), ['Homework from your coach', 'Fly more: at least 6 % of the time in the air.']);
  x.neu('2-1', spiel({ date: '2028-02-22', ich: { luft: 9 } }));
  x.neu('3-1', spiel({ date: '2028-02-23', ich: { luft: 3 } }));
  x.neu('4-1', spiel({ date: '2028-02-24', ich: { luft: 7 } }));
  assert.deepEqual([x.rl.hausaufgabe.spiele, x.rl.hausaufgabe.fertig, x.xp], [[true, false, true], undefined, []]);
  x.neu('5-1', spiel({ date: '2028-02-25', ich: { luft: 12 } }));
  assert.equal(x.rl.hausaufgabe.fertig, '2028-02-21');
  assert.deepEqual([x.xp, x.state.trust, x.posts.at(-1)[0]], [[150], 53, 'Homework done']);
  x.neu('6-1', spiel({ date: '2028-02-26', ich: { luft: 1 } }));
  assert.equal(x.rl.hausaufgabe.von, '1-1', 'one a week');
});

test('homework not done by Sunday: a message on the next day, then a new one with the next game', () => {
  const x = karriere();
  x.neu('1-1', spiel({ date: '2028-02-21', ich: { luft: 2 } }));
  x.state.currentDate = '2028-02-28';
  x.a.aufnahmen(x.state, x.rl);
  assert.equal(x.posts.at(-1)[0], 'Homework not done');
  x.a.aufnahmen(x.state, x.rl);
  assert.equal(x.posts.filter((p) => p[0] === 'Homework not done').length, 1, 'once');
  x.neu('2-1', spiel({ date: '2028-02-28', ich: { luft: 2 } }));
  assert.equal(x.rl.hausaufgabe.woche, '2028-02-28');
});

test('records: the first recordings are only noted, a beaten one and a goal at 0:00 bring a message, titles stay', () => {
  const x = karriere();
  x.neu('1-1', spiel({ date: '2028-02-20', tore: [{ t: 10, team: 0, schuetze: 0, kmh: 110, hoehe: 93, uhr: 280 }] }));
  assert.deepEqual(x.posts.filter((p) => p[0].startsWith('New record')), []);
  x.neu('2-1', spiel({ date: '2028-02-21', tore: [{ t: 10, team: 0, schuetze: 0, kmh: 145, hoehe: 93, uhr: 290 }, { t: 20, team: 0, schuetze: 0, kmh: 90, hoehe: 93, uhr: 200 }, { t: 30, team: 0, schuetze: 0, kmh: 90, hoehe: 93, uhr: 0 }] }));
  const rekorde = x.posts.filter((p) => p[0].startsWith('New record')).map((p) => p[0]);
  assert.deepEqual(rekorde.sort(), ['New record: fastest goal', 'New record: fastest goal after a kickoff', 'New record: goal at 0:00', 'New record: most goals in a game']);
  assert.deepEqual(x.posts.find((p) => p[0] === 'New record: fastest goal')[1], 'Your goal against {club} flew at {n} km/h.');
  assert.deepEqual(x.rl.replays.titel.map((t) => t.k), ['rakete', 'hattrick']);
  const n = x.posts.length;
  x.a.aufnahmen(x.state, x.rl);
  assert.equal(x.posts.length, n, 'nothing twice');
});

test('scouting: before a final against a club with two recorded games, once; not without them', () => {
  const tore = [{ t: 10, team: 1, schuetze: 2, vorlage: 3 }];
  const x = karriere({ '1-1': spiel({ date: '2028-02-01', tore }), '2-1': spiel({ date: '2028-02-10', tore }) });
  x.state.fixtures.push({ id: 99, date: '2028-02-22', stage: 'grand_final', homeId: GEGNER, awayId: MEIN, played: false }, { id: 98, date: '2028-02-22', stage: 'group', homeId: MEIN, awayId: GEGNER, played: false });
  x.a.scouting(x.state, x.rl);
  const p = x.posts.at(-1);
  assert.deepEqual(p.slice(0, 3), ['Scouting: {club} before the final', 'From {n} recorded games against them.', '{name} scores most against you: {n} goals.']);
  assert.ok(p.includes('Your last series against them: {results}.'));
  x.a.scouting(x.state, x.rl);
  assert.equal(x.posts.length, 1);
  const y = karriere({ '1-1': spiel({ date: '2028-02-01', tore }) });
  y.state.fixtures.push({ id: 99, date: '2028-02-21', stage: 'final', homeId: MEIN, awayId: GEGNER, played: false });
  y.a.scouting(y.state, y.rl);
  assert.deepEqual(y.posts, []);
});

test('press: after a 2v2 win with five goals set up for each other the questions are about the duo, answers add chemistry', () => {
  assert.equal(PK.anlass({ gewonnen: true, duo: true }), 'duo');
  assert.equal(PK.anlass({ gewonnen: false, duo: true }), null);
  assert.equal(PK.anlass({ finale: true, gewonnen: true, duo: true }), 'sieg', 'a final comes first');
  assert.deepEqual(['bescheiden', 'selbst', 'frech'].map((a) => PK.folgen({ players: [] }, a, false, true).chemie), [2, 4, 4]);
  assert.equal(PK.folgen({ players: [] }, 'selbst', false).chemie, 0);
  const x = start();
  x.tu({ art: 'start' });
  const rl = x.s.rlhu, partner = x.s.players.find((p) => p.teamId === x.s.userTeamId && p.id !== x.s.userPlayerId).id;
  rl.chemie = { [partner]: { c: 10, spiele: 2, s: 2, n: 0, vb: [3, 3] } };
  rl.presse = { offen: { anlass: 'duo', seit: x.s.currentDate, bis: R.plusTage(x.s.currentDate, 3), kontext: { fx: 1, event: '', club: '', rivale: null, partner, n: 6 }, antworten: [] }, zuletzt: null, serie: 1, fx: [] };
  assert.deepEqual(x.tu({ art: 'presse', wahl: 'selbst' }), { ok: true });
  assert.equal(rl.chemie[partner].c, 14);
});
