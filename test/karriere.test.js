'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { profil, zusatzTitel } = require('../addon/karriere.js');
const { spielstand, ICH } = require('./spielstand.js');

const lade = (aendern = () => {}) => { const s = spielstand(); aendern(s); return profil(s, s.seasonHistory); };
const platz = (p, art) => p.ich.plaetze.find((x) => x.art === art);

test('best placements count with the club you played for', () => {
  const p = lade();
  const open = platz(p, 'open');
  assert.equal(open.platz, 1);
  assert.equal(open.anzahl, 2);
  assert.deepEqual(open.clubs, [{ name: 'Adler', anzahl: 1 }, { name: 'Chamäleons', anzahl: 1 }]);
  const major = platz(p, 'major');
  assert.deepEqual([major.platz, major.name, major.saison, major.clubs], [3, 'Boston Major', 1, [{ name: 'Adler', anzahl: 1 }]]);
});

test('no placement without playing, even if the club took part', () => {
  const p = lade();
  assert.equal(platz(p, 'worlds').platz, null);
  assert.equal(platz(p, 'lcq').platz, null);
});

test('1v1 and 2v2 come from the placements, with partner', () => {
  const p = lade();
  assert.deepEqual([platz(p, 'worlds1v1').platz, platz(p, 'worlds1v1').saison], [1, 1]);
  assert.equal(platz(p, 'worlds2v2').platz, null);
  const q = lade((s) => { s.seasonHistory[0].events.find((e) => e.id === 113).placings[1] = { place: 2, name: 'Ich & Zwei', playerIds: [ICH, 2] }; });
  assert.deepEqual([platz(q, 'worlds2v2').platz, platz(q, 'worlds2v2').partner], [2, 'Zwei']);
});

test('a season without single games counts for the club at the end of the season', () => {
  const p = lade((s) => { s.seasonHistory[0].fixtures = []; });
  assert.equal(platz(p, 'lcq').platz, 2);
});

test('stats: career is the past plus the current season', () => {
  const { statistik } = lade().ich;
  assert.equal(statistik.saison.goals, 5);
  assert.equal(statistik.karriere.goals, 25);
  assert.equal(statistik.karriere.games, 13);
  assert.equal(statistik.duelle.goals, 30);
});

test('awards and clubs, newest first', () => {
  const { ich } = lade();
  assert.deepEqual(ich.auszeichnungen, [{ saison: 2, anzahl: 2 }, { saison: 1, anzahl: 1 }]);
  assert.deepEqual(ich.stationen.map((x) => [x.club, x.saisonVon, x.aktuell]), [['Chamäleons', 2, true], ['Biber', 1, false], ['Adler', 1, false]]);
  assert.equal(ich.stationen[2].bis, 'Boston Major');
});

test('team: own tournaments of the club, leftovers from last season not twice', () => {
  const { team } = lade();
  assert.equal(team.club.name, 'Chamäleons');
  assert.deepEqual(team.turniere.map((t) => [t.name, t.saison, t.platz]), [['Open 1', 2, 1], ['Last Chance Qualifier', 1, 2], ['Open 2', 1, 1], ['Open 1', 1, 2]]);
  assert.deepEqual(team.plaetze.map((x) => [x.art, x.platz, x.anzahl]), [['open', 1, 2], ['lcq', 2, 1]]);
  assert.deepEqual([team.laeuft.name, team.laeuft.stand], ['Lyon Major', 'playoffs']);
});

test('team: ranking, a tie shares the place', () => {
  const { team } = lade();
  assert.deepEqual([team.rang, team.punkte, team.rangRegion], [2, 40, 1]);
});

test('team: roster with starters first, the own player is included', () => {
  const { kader } = lade().team;
  assert.deepEqual(kader.map((k) => [k.name, k.rating, k.start, k.ich]), [['Ich', 90, true, true], ['<b>Sechs</b>', 85, true, false], ['Fünf', 80, true, false]]);
});

test('titles are listed in order of time with the tournament they were earned in', () => {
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

test('duel titles: keys and real title IDs', () => {
  const s = spielstand();
  const t = zusatzTitel(s, s.seasonHistory);
  const wm = t.find((x) => x.key === 'rlhu:1v1:worlds_champion:2027');
  assert.deepEqual([wm.id, wm.text, wm.stufe], ['RLCS_2026_1v1_World_Champion', 'RLCS 2027 1v1 World Champion', 5]);
  assert.equal(t.find((x) => x.key === 'rlhu:2v2:contender:2027').id, 'RLCS_2026_Contender');
  assert.equal(new Set(t.map((x) => x.key)).size, t.length);
});

test('titles of the Ultimate League stand next to the others, but are never put on by themselves', () => {
  const ohne = lade(), titel = [{ k: 'meister', div: 0, jahr: 2028, season: 2, datum: '2028-09-02', text: 'ULTIMATE LEAGUE 2028 CHAMPION' }, { k: 'mvp', div: 1, jahr: 2027, season: 1, datum: '2027-07-20', text: 'DIVISION 2 2027 MVP' }];
  const p = lade((s) => { s.rlhu = { liga: { titel } }; }), eigene = p.titel.filter((t) => t.key.startsWith('rlhu:liga:'));
  assert.deepEqual(eigene.map((t) => [t.key, t.id, t.text, t.stufe, t.saison]), [
    ['rlhu:liga:mvp:1:2027', 'RLCS_2026_Regional_Champion', 'DIVISION 2 2027 MVP', 1, 1], ['rlhu:liga:meister:0:2028', 'RLCS_2026_World_Champion', 'ULTIMATE LEAGUE 2028 CHAMPION', 5, 2],
  ]);
  assert.deepEqual(p.titel.filter((t) => !eigene.includes(t)), ohne.titel);
  assert.equal(p.aktiv, ohne.aktiv);
  assert.deepEqual(lade((s) => { s.rlhu = { plan: [] }; }).titel, ohne.titel);
  assert.equal(lade((s) => { s.rlhu = { liga: { titel } }; s.locker = { title: 'rlhu:liga:mvp:1:2027' }; }).aktiv, 'rlhu:liga:mvp:1:2027');
});

test('3v3 titles the hub never awarded are added from earlier seasons', () => {
  const p = lade((s) => { s.players[0].titles = [{ k: 'regional_champion', y: 2027 }]; });
  assert.deepEqual(p.titel.filter((t) => t.modus === '3v3').map((t) => [t.key, t.text, t.turnier, t.saison]), [
    ['k:contender:2027:', 'RLCS 2027 Contender', 'Open 1', 1],
    ['k:regional_champion:2027:', 'RLCS 2027 Regional Champion', 'Open 2', 1],
    ['k:major_contender:2027:Boston', 'RLCS 2027 Boston Major Contender', 'Boston Major', 1],
    ['k:regional_champion:2028:', 'RLCS 2028 Regional Champion', 'Open 1', 2],
  ]);
  assert.equal(p.aktiv, 'k:regional_champion:2027:', 'the hub only wears titles it knows by itself');
  assert.equal(lade((s) => { s.players[0].titles = []; s.locker = { title: 'k:major_contender:2027:Boston' }; }).aktiv, 'k:major_contender:2027:Boston');
});

test('no duplicate if the hub names the host of a major differently', () => {
  const p = lade((s) => { s.seasonHistory[0].events.find((e) => e.kind === 'major').name = 'Major 1'; });
  assert.deepEqual(p.titel.filter((t) => t.key.includes('major')).map((t) => t.key), ['k:major_contender:2027:Boston']);
});

test('duels left over from last season do not count for the new one', () => {
  const p = lade((s) => { s.duels = { season: 1, events: s.seasonHistory[0].events.filter((e) => e.mode) }; });
  assert.equal(p.ich.plaetze[0].anzahl, 1);
});

test('a tournament your club played without you gives no title', () => {
  const p = lade((s) => { s.players[0].titles = []; });
  assert.ok(!p.titel.some((t) => t.modus === '3v3' && t.key.includes('worlds')));
});

test('duel wins from seasons that are no longer in the save count through the player record', () => {
  const p = lade((s) => {
    s.season = 4; s.seasonHistory = [];
    s.players[0].duels.titles = [{ season: 1, mode: 1, kind: 'finals', regionId: null }, { season: 3, mode: 2, kind: 'open', regionId: 'eu' }];
  });
  assert.deepEqual(p.titel.filter((t) => t.modus !== '3v3').map((t) => [t.text, t.saison]), [
    ['RLCS 2025 1v1 World Championship Contender', 1], ['RLCS 2025 1v1 World Champion', 1], ['RLCS 2027 2v2 Contender', 3], ['RLCS 2027 2v2 Regional Champion', 3],
  ]);
  assert.deepEqual([p.ich.plaetze[0].platz, p.ich.plaetze[0].saison], [1, 1]);
});

test('1v1 and 2v2 wins from the player record stay separate stops on the career path', () => {
  const p = lade((s) => { s.season = 4; s.seasonHistory = []; s.players[0].duels.titles = [1, 2].map((mode) => ({ season: 1, mode, kind: 'open', regionId: 'eu' })); });
  assert.deepEqual(p.titel.filter((t) => t.saison === 1).map((t) => t.turnier), ['1v1 Open', '1v1 Open', '2v2 Open', '2v2 Open']);
});

test('the player record does not count a win twice', () => {
  const vorher = lade();
  const p = lade((s) => { s.players[0].duels.titles = [{ season: 1, mode: 1, kind: 'finals', regionId: null }, { season: 1, mode: 1, kind: 'open', regionId: 'eu' }]; });
  assert.deepEqual(p.titel, vorher.titel);
  assert.deepEqual(p.ich.plaetze, vorher.ich.plaetze);
});

test('a title without a matching tournament is not lost', () => {
  const { titel } = lade((s) => s.players[0].titles.push({ k: 'worlds_champion', y: 2030 }, { k: 'worlds_elite', y: 2021, id: 'RLCS_X_Elite' }));
  assert.deepEqual(titel.filter((t) => !t.turnier).map((t) => t.key), ['k:worlds_champion:2030:']);
});

test('a new career without tournaments and a manager career open without errors', () => {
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

test('without a club there is no team, but still the own tab', () => {
  const p = lade((s) => { s.userTeamId = -1; });
  assert.equal(p.team, null);
  assert.equal(platz(p, 'open').platz, 1);
});

test('active title: the choice, otherwise the highest 3v3 title like the hub', () => {
  assert.equal(lade().aktiv, 'k:major_contender:2027:Boston');
  assert.equal(lade((s) => s.players[0].titles.push({ k: 'worlds_contender', y: 2027 }, { k: 'major_champion', y: 2026, h: 'Paris' })).aktiv, 'k:major_champion:2026:Paris');
  assert.equal(lade((s) => { s.locker = { title: 'rlhu:1v1:worlds_champion:2027' }; }).aktiv, 'rlhu:1v1:worlds_champion:2027');
  assert.equal(lade((s) => { s.locker = { title: 'does not exist' }; }).aktiv, 'k:major_contender:2027:Boston');
  assert.equal(lade((s) => { s.players[0].titles = []; }).aktiv, null);
});

test('season MVP from the honours, only your own', () => {
  assert.deepEqual(lade((s) => { s.honours = ['Saison 1: Adler ist Weltmeister  |  MVP: Ich (19 MVPs)', 'Saison 2: Biber ist Weltmeister  |  MVP: Ichabod (3 MVPs)', 'RLCS 1v1']; }).ich.saisonMvp, [1]);
});

test('a goal of the month of mine is a title to wear', () => {
  const { zusatzTitel } = require('../addon/karriere.js');
  const s = { players: [{ id: 1 }], userPlayerId: 1, season: 3, events: [], fixtures: [], rlhu: { replays: { tdm: [{ monat: '2028-02', ich: true, datum: '2028-03-01' }, { monat: '2028-03', ich: false }] } } };
  const t = zusatzTitel(s, []).filter((x) => x.key.startsWith('rlhu:tdm'));
  assert.deepEqual(t.map((x) => [x.key, x.text, x.jahr]), [['rlhu:tdm:2028-02', 'Goal of the Month February 2028', 2028]]);
});
