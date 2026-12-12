'use strict';
// Kleiner erfundener Spielstand im Format des Hubs. Saison 1: erst Adler, dann Biber, am Ende bei den Chamäleons.
// Saison 2 läuft, der Spieler ist bei den Chamäleons.
const ICH = 1;
const clubs = [
  { id: 10, name: 'Adler', logo: 'a.png', region: 'eu', playerIds: [2, 3] },
  { id: 11, name: 'Biber', logo: 'b.png', region: 'eu', playerIds: [4] },
  { id: 12, name: 'Chamäleons', logo: 'c.png', region: 'sam', playerIds: [ICH, 5, 6], lineup: [5, 6], followers: 500, manager: { name: 'Chefin' } },
  { id: 13, name: 'Dachse', logo: 'd.png', region: 'sam', playerIds: [7] },
];
const turnier = (id, kind, name, start, plaetze, extra = {}) => ({
  id, kind, name, startDate: start, endDate: start.slice(0, 8) + '28', stage: 'done',
  standings: plaetze.map((teamId, i) => ({ teamId, placement: i + 1 })), ...extra,
});
const duell = (id, mode, kind, name, start, placings, extra = {}) => ({
  id, mode, kind, name, startDate: start, endDate: start.slice(0, 8) + '28', stage: 'done',
  placings: placings.map((p, i) => ({ place: i + 1, name: p.name, playerIds: p.ids })), ...extra,
});
const spiel = (eventId, homeId, awayId, userPlayed = true) => ({ eventId, homeId, awayId, userPlayed, games: [] });

const saison1 = {
  season: 1, userTeamId: 12, userPlayerId: ICH, teams: clubs, players: [{ id: ICH, name: 'Ich', teamId: 12 }],
  events: [
    turnier(100, 'open', 'Open 1', '2026-11-01', [11, 10]),
    turnier(101, 'open', 'Open 2', '2027-01-01', [10, 11]),
    turnier(102, 'major', 'Boston Major', '2027-02-01', [13, 11, 10]),
    turnier(103, 'open', 'Open 4', '2027-03-01', [10, 11]),
    turnier(104, 'lcq', 'Last Chance Qualifier', '2027-08-01', [10, 12]),
    turnier(105, 'worlds', 'World Championship', '2027-09-01', [10, 11]),
    duell(110, 1, 'open', 'RLCS 1v1 Open', '2027-06-01', [{ name: 'Ich', ids: [ICH] }, { name: 'X', ids: [7] }]),
    duell(111, 1, 'finals', 'RLCS 1v1 World Championship', '2027-09-02', [{ name: 'Ich', ids: [ICH] }, { name: 'X', ids: [7] }]),
    duell(112, 2, 'open', 'RLCS 2v2 Open', '2027-07-01', [{ name: 'Y', ids: [7, 8] }, { name: 'Ich & Zwei', ids: [ICH, 2] }]),
    duell(113, 2, 'finals', 'RLCS 2v2 World Championship', '2027-09-03', [{ name: 'Y', ids: [7, 8] }, { name: 'Z', ids: [3, 4] }]),
  ],
  regionEvents: { sam: [turnier(120, 'open', 'Open 1', '2026-11-01', [13, 12]), turnier(121, 'open', 'Open 2', '2027-01-01', [12, 13])] },
  fixtures: [
    spiel(100, 10, 11), spiel(100, 13, 10), spiel(101, 10, 11), spiel(101, 10, 13),
    // Im Boston Major nur ein Spiel: Die eigene Seite verraten die Zeilen der Anzeigetafel.
    { ...spiel(102, 11, 10), games: [{ homeLines: [{ id: 4 }], awayLines: [{ id: ICH }] }] },
    spiel(103, 11, 10), spiel(103, 13, 11), spiel(105, 10, 11, false),
  ],
};

const spielstand = () => structuredClone({
  mode: 'player', season: 2, startDate: '2026-10-01', currentDate: '2028-02-01', userTeamId: 12, userPlayerId: ICH, trust: 70, wallet: { balance: 1234 },
  regions: [{ id: 'eu', name: 'Europe' }, { id: 'sam', name: 'South America' }],
  teams: clubs,
  players: [
    { id: ICH, name: 'Ich', isUser: true, teamId: 12, rating: 90, age: 18, nation: 'Germany', contractSeasons: 2, wage: 100, followers: 9, morale: 80,
      season: { games: 3, wins: 2, mvps: 1, goals: 5, shots: 10, assists: 1, saves: 2 },
      career: { games: 10, wins: 6, mvps: 4, goals: 20, shots: 40, assists: 3, saves: 8 },
      duels: { stats: { games: 4, wins: 4, mvps: 2, goals: 30, shots: 50, assists: 0, saves: 1 } },
      titles: [{ k: 'contender', y: 2027 }, { k: 'regional_champion', y: 2027 }, { k: 'major_contender', y: 2027, h: 'Boston' }, { k: 'regional_champion', y: 2028 }],
      awards: [{ kind: 'mvp', season: 1 }, { kind: 'mvp', season: 2 }, { kind: 'mvp', season: 2 }] },
    { id: 5, name: 'Fünf', teamId: 12, rating: 80 }, { id: 6, name: '<b>Sechs</b>', teamId: 12, rating: 85 },
  ],
  ranking: { 10: 5, 11: 50, 12: 40, 13: 40 },
  events: [
    turnier(200, 'open', 'Open 1', '2027-11-01', [12, 13]),
    turnier(201, 'major', 'Lyon Major', '2028-02-01', [], { stage: 'playoffs', field: [12, 13] }),
    turnier(202, 'worlds', 'World Championship', '2028-09-01', [], { stage: 'pending' }),
  ],
  // Der Hub räumt die Turniere der Vorsaison hier nicht weg.
  regionEvents: { sam: saison1.regionEvents.sam, eu: [turnier(220, 'open', 'Open 1', '2027-11-01', [10, 11])] },
  fixtures: [spiel(200, 12, 13)],
  duels: { events: [duell(210, 1, 'open', 'RLCS 1v1 Open', '2028-06-01', [], { stage: 'pending' })] },
  seasonHistory: [saison1],
  locker: null,
});

module.exports = { spielstand, ICH };
