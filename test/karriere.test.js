'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { profil, duelTitel } = require('../addon/karriere.js');
const { spielstand, ICH } = require('./spielstand.js');

const lade = (aendern = () => {}) => { const s = spielstand(); aendern(s); return profil(s, s.seasonHistory); };
const platz = (p, art) => p.ich.plaetze.find((x) => x.art === art);

test('beste Plätze zählen mit dem Club, für den man gespielt hat', () => {
  const p = lade();
  const open = platz(p, 'open');
  assert.equal(open.platz, 1);
  assert.equal(open.anzahl, 2);
  assert.deepEqual(open.clubs, [{ name: 'Adler', anzahl: 1 }, { name: 'Chamäleons', anzahl: 1 }]);
  const major = platz(p, 'major');
  assert.deepEqual([major.platz, major.name, major.saison, major.clubs], [3, 'Boston Major', 1, [{ name: 'Adler', anzahl: 1 }]]);
});

test('ohne eigenes Spiel kein Platz, auch wenn der Club dabei war', () => {
  const p = lade();
  assert.equal(platz(p, 'worlds').platz, null);
  assert.equal(platz(p, 'lcq').platz, null);
});

test('1v1 und 2v2 kommen aus den Platzierungen, mit Partner', () => {
  const p = lade();
  assert.deepEqual([platz(p, 'worlds1v1').platz, platz(p, 'worlds1v1').saison], [1, 1]);
  assert.equal(platz(p, 'worlds2v2').platz, null);
  const q = lade((s) => { s.seasonHistory[0].events.find((e) => e.id === 113).placings[1] = { place: 2, name: 'Ich & Zwei', playerIds: [ICH, 2] }; });
  assert.deepEqual([platz(q, 'worlds2v2').platz, platz(q, 'worlds2v2').partner], [2, 'Zwei']);
});

test('Saison ohne Einzelspiele zählt für den Club am Saisonende', () => {
  const p = lade((s) => { s.seasonHistory[0].fixtures = []; });
  assert.equal(platz(p, 'lcq').platz, 2);
});

test('Statistik: Karriere ist Vergangenes plus laufende Saison', () => {
  const { statistik } = lade().ich;
  assert.equal(statistik.saison.goals, 5);
  assert.equal(statistik.karriere.goals, 25);
  assert.equal(statistik.karriere.games, 13);
  assert.equal(statistik.duelle.goals, 30);
});

test('Auszeichnungen und Stationen, neueste zuerst', () => {
  const { ich } = lade();
  assert.deepEqual(ich.auszeichnungen, [{ saison: 2, anzahl: 2 }, { saison: 1, anzahl: 1 }]);
  assert.deepEqual(ich.stationen.map((x) => [x.club, x.saisonVon, x.aktuell]), [['Chamäleons', 2, true], ['Biber', 1, false], ['Adler', 1, false]]);
  assert.equal(ich.stationen[2].bis, 'Boston Major');
});

test('Team: eigene Turniere des Clubs, Reste der Vorsaison nicht doppelt', () => {
  const { team } = lade();
  assert.equal(team.club.name, 'Chamäleons');
  assert.deepEqual(team.turniere.map((t) => [t.name, t.saison, t.platz]), [['Open 1', 2, 1], ['Last Chance Qualifier', 1, 2], ['Open 2', 1, 1], ['Open 1', 1, 2]]);
  assert.deepEqual(team.plaetze.map((x) => [x.art, x.platz, x.anzahl]), [['open', 1, 2], ['lcq', 2, 1]]);
  assert.deepEqual([team.laeuft.name, team.laeuft.stand], ['Lyon Major', 'playoffs']);
});

test('Team: Rangliste, Gleichstand teilt sich den Platz', () => {
  const { team } = lade();
  assert.deepEqual([team.rang, team.punkte, team.rangRegion], [2, 40, 1]);
});

test('Team: Kader mit Startern zuerst, der eigene Spieler ist dabei', () => {
  const { kader } = lade().team;
  assert.deepEqual(kader.map((k) => [k.name, k.rating, k.start, k.ich]), [['Ich', 90, true, true], ['<b>Sechs</b>', 85, true, false], ['Fünf', 80, true, false]]);
});

test('Titel stehen in zeitlicher Reihenfolge beim Turnier, in dem sie verdient wurden', () => {
  const { titel } = lade();
  assert.deepEqual(titel.map((t) => [t.text, t.turnier, t.saison]), [
    ['RLCS 2027 Contender', 'Open 1', 1],
    ['RLCS 2027 Regional Champion', 'Open 2', 1],
    ['RLCS 2027 Boston Major Contender', 'Boston Major', 1],
    ['RLCS 2027 1v1 Contender', '1v1 Open', 1],
    ['RLCS 2027 1v1 Regional Champion', '1v1 Open', 1],
    ['RLCS 2027 2v2 Contender', '2v2 Open', 1],
    ['RLCS 2027 1v1 World Championship Contender', '1v1 Worlds', 1],
    ['RLCS 2027 1v1 World Champion', '1v1 Worlds', 1],
    ['RLCS 2028 Regional Champion', 'Open 1', 2],
  ]);
  assert.equal(titel[0].key, 'k:contender:2027:');
  assert.equal(titel[2].key, 'k:major_contender:2027:Boston');
});

test('Duell-Titel: Schlüssel und echte Titel-IDs', () => {
  const s = spielstand();
  const t = duelTitel(s, s.seasonHistory);
  const wm = t.find((x) => x.key === 'rlhu:1v1:worlds_champion:2027');
  assert.deepEqual([wm.id, wm.text, wm.stufe], ['RLCS_2026_1v1_World_Champion', 'RLCS 2027 1v1 World Champion', 5]);
  assert.equal(t.find((x) => x.key === 'rlhu:2v2:contender:2027').id, 'RLCS_2026_Contender');
  assert.equal(new Set(t.map((x) => x.key)).size, t.length);
});

test('ein Titel ohne passendes Turnier geht nicht verloren', () => {
  const { titel } = lade((s) => s.players[0].titles.push({ k: 'worlds_champion', y: 2030 }, { k: 'worlds_elite', y: 2021, id: 'RLCS_X_Elite' }));
  assert.deepEqual(titel.filter((t) => !t.turnier).map((t) => t.key), ['k:worlds_champion:2030:']);
});

test('neue Karriere ohne Turniere und Manager-Karriere öffnen ohne Fehler', () => {
  const neu = lade((s) => Object.assign(s, { season: 1, seasonHistory: [], events: [], regionEvents: undefined, fixtures: [], duels: undefined, ranking: {}, players: [{ id: ICH, name: 'Ich', teamId: 12, rating: 60 }] }));
  assert.ok(neu.ich.plaetze.every((x) => x.platz === null));
  assert.deepEqual(neu.titel, []);
  assert.equal(neu.ich.statistik.karriere.games, 0);
  assert.equal(neu.team.rang, null);
  const chef = lade((s) => { s.mode = 'manager'; s.userPlayerId = null; });
  assert.equal(chef.ich, null);
  assert.equal(chef.titel, null);
  assert.equal(chef.team.club.name, 'Chamäleons');
});

test('ohne Club gibt es kein Team, aber den eigenen Reiter', () => {
  const p = lade((s) => { s.userTeamId = -1; });
  assert.equal(p.team, null);
  assert.equal(platz(p, 'open').platz, 1);
});

test('aktiver Titel: die Wahl, sonst wie der Hub der höchste 3v3-Titel', () => {
  assert.equal(lade().aktiv, 'k:major_contender:2027:Boston');
  assert.equal(lade((s) => s.players[0].titles.push({ k: 'worlds_contender', y: 2027 }, { k: 'major_champion', y: 2026, h: 'Paris' })).aktiv, 'k:major_champion:2026:Paris');
  assert.equal(lade((s) => { s.locker = { title: 'rlhu:1v1:worlds_champion:2027' }; }).aktiv, 'rlhu:1v1:worlds_champion:2027');
  assert.equal(lade((s) => { s.locker = { title: 'gibt es nicht' }; }).aktiv, 'k:major_contender:2027:Boston');
  assert.equal(lade((s) => { s.players[0].titles = []; }).aktiv, null);
});

test('Saison-MVP aus den Erfolgen, nur der eigene', () => {
  assert.deepEqual(lade((s) => { s.honours = ['Saison 1: Adler ist Weltmeister  |  MVP: Ich (19 MVPs)', 'Saison 2: Biber ist Weltmeister  |  MVP: Ichabod (3 MVPs)', 'RLCS 1v1']; }).ich.saisonMvp, [1]);
});
