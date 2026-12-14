'use strict';
// Made-up career for the wiki in the hub's format. Season 1 is in the archive, season 2 is running, today is the last day of a major.
// 1 (me) and 2 changed clubs, 3 has retired, 4 changed without a date, 5 came from nowhere, 7 is only in the archive, 8 is new.
const ICH = 1;
const club = (id, name, region, extra = {}) => ({ id, name, abbrev: name.slice(0, 3).toUpperCase(), logo: `${id}.png`, region, playerIds: [], ...extra });
const zeile = (id, goals = 1, saves = 0) => ({ id, name: `alt${id}`, goals, assists: 1, saves, shots: goals + 2, points: goals * 100 });
const spiel = (heim, gast, overtime = false) => ({ homeGoals: heim.reduce((n, z) => n + z.goals, 0), awayGoals: gast.reduce((n, z) => n + z.goals, 0), overtime, homeLines: heim, awayLines: gast });
function partie(id, wo, date, homeId, awayId, games, extra = {}) {
  const homeWins = games.filter((g) => g.homeGoals > g.awayGoals).length;
  return { id, ...wo, date, stage: 'group', homeId, awayId, bestOf: 1, played: true, games, homeWins, awayWins: games.length - homeWins, mvpId: games[0].homeLines[0].id, ...extra };
}

// Where the hub takes the two sides of a playoff match from
const VON = { qfa: ['lbr1a', 'ubr1a-'], qfb: ['ubr1b-', 'lbr1b'], sfa: ['ubr1b', 'qfa'], sfb: ['qfb', 'ubr1a'], final: ['sfb', 'sfa'] };
const KURZ = { final: ['sf1', 'sf2'] };
const STUFE = { u: 'upper', l: 'lower', q: 'quarter', s: 'semi', f: 'final' };
// playoffs(7, { ubr1a: [10, 11, 10], … }): side, side, winner
const playoffs = (nr, spiele, von = VON) => Object.entries(spiele).map(([id, [teamA, teamB, winner, extra]]) => {
  const quelle = (x) => (x ? { from: `E${nr}P-${x.replace('-', '')}`, take: x.endsWith('-') ? 'loser' : 'winner' } : { seed: 0 });
  return { id: `E${nr}P-${id}`, stage: STUFE[id[0]], bestOf: 3, a: quelle((von[id] || [])[0]), b: quelle((von[id] || [])[1]), teamA, teamB, winner, ...extra };
});
const turnier = (id, kind, name, startDate, endDate, stage, plaetze = [], extra = {}) => ({
  id, kind, name, startDate, endDate, stage, groupBestOf: 1, playoffBestOf: 3, finalBestOf: 3, slots: [], groups: [],
  standings: plaetze.map(([teamId, prize], i) => ({ teamId, placement: i + 1, points: 10 - i, prize })), ...extra,
});

const REGIONEN = [{ id: 'eu', name: 'Europe', short: 'EU' }, { id: 'sam', name: 'South America', short: 'SAM' }];
const REGIONAL = turnier(120, 'open', 'Open 1', '2026-11-14', '2026-11-16', 'done', [[12], [13]]);

const archiv = () => structuredClone({
  season: 1, userTeamId: 12, userPlayerId: ICH, userRegion: 'sam', startDate: '2026-11-14', endDate: '2027-10-13', regions: REGIONEN,
  teams: [club(10, 'Adler', 'eu'), club(11, 'Alter Biber', 'eu'), club(12, 'Chamäleons', 'sam'), club(13, 'Dachse', 'sam'), club(14, 'Eber', 'eu'),
    club(95000, 'Ich', 'eu', { playerIds: [1], duelSide: true }), club(95001, 'Zoé', 'eu', { playerIds: [2], duelSide: true })],
  players: [[1, 'Ich', 12], [2, 'Zoé', 11], [3, 'Alt', 11], [4, 'Vier', 10], [5, 'Fünf', -1], [6, 'Sechs', 12], [7, 'Weg', 14]]
    .map(([id, name, teamId]) => ({ id, name, teamId, age: 20, retired: false, season: { games: id, wins: 1, goals: 2, assists: 0, saves: 0, shots: 4, mvps: 0 } })),
  events: [
    // The hub only writes the region down when the career moves to another one.
    turnier(100, 'open', 'Open 1', '2026-11-14', '2026-11-16', 'done', [[10, 2000], [11, 1000]], { regionId: 'eu', championId: 10, mvpId: 1, slots: playoffs(100, { final: [11, 10, 10, { fixtureId: 2 }] }) }),
    turnier(103, 'major', 'Boston Major', '2027-02-19', '2027-02-23', 'done', [[12, 9000], [10, 5000]], { championId: 12 }),
    { id: 110, mode: 1, kind: 'open', regionId: 'eu', name: 'RLCS 1v1 Open', startDate: '2027-06-12', endDate: '2027-06-14', stage: 'done', championId: 95000, slots: [], groups: [],
      placings: [{ place: 1, teamId: 95000, name: 'Ich', playerIds: [1], prize: 700 }, { place: 2, teamId: 95001, name: 'Zoé', playerIds: [2], prize: 300 }] },
  ],
  regionEvents: { sam: [REGIONAL] },
  fixtures: [
    partie(1, { eventId: 100 }, '2026-11-14', 10, 11, [spiel([zeile(1, 4), zeile(3)], [zeile(2, 2, 6), zeile(7)])]),
    partie(2, { eventId: 100 }, '2026-11-16', 11, 10, [spiel([zeile(2, 1), zeile(7)], [zeile(1, 3), zeile(3)]), spiel([zeile(2, 0), zeile(7)], [zeile(1, 2), zeile(3, 0)], true)], { bestOf: 3, stage: 'final', mvpId: 1 }),
    partie(3, { eventId: 103 }, '2027-02-22', 12, 10, [spiel([zeile(6, 5)], [zeile(1, 4), zeile(3, 0)])]),
    partie(4, { duelId: 110, mode: 1 }, '2027-06-14', 95000, 95001, [spiel([zeile(1, 9)], [zeile(2, 3)])], { eventId: undefined, stage: 'final' }),
  ],
});

const karriere = () => structuredClone({
  mode: 'player', season: 2, startDate: '2026-10-01', currentDate: '2028-02-22', userTeamId: 12, userPlayerId: ICH, userRegion: 'sam', regions: REGIONEN,
  teams: [club(10, 'Adler', 'eu'), club(11, 'Biber', 'eu'), club(12, 'Chamäleons', 'sam', { manager: { name: 'Chefin' }, followers: 500 }), club(13, 'Dachse', 'sam')],
  players: [
    { id: 1, name: 'Ich', teamId: 12, rating: 90, age: 21, nation: 'Germany', followers: 9000, signedDate: '2027-10-12', titles: [{ k: 'contender', y: 2027 }, { k: 'major_champion', y: 2027, h: 'Boston' }, { k: 'hub_secret', y: 2027 }], isUser: true },
    { id: 2, name: 'Zoé', teamId: 10, rating: 84, age: 22, nation: 'France', signedDate: '2027-10-25' }, { id: 3, name: 'Alt', teamId: -2, retired: true, rating: 60, age: 36 },
    { id: 4, name: 'Vier', teamId: 13, rating: 70, age: 20 }, { id: 5, name: 'Fünf', teamId: 13, rating: 75, age: 19, signedDate: '2027-10-20' },
    { id: 6, name: '<b>Sechs</b>', teamId: 12, rating: 80, age: 24, nation: 'Brazil' }, { id: 8, name: 'Neu', teamId: 11, rating: 50, age: 16 },
  ].map((p) => ({ season: { games: p.id === 3 ? 0 : 5, wins: 3, goals: 6, assists: 1, saves: 2, shots: 12, mvps: 1 }, ...p })),
  ranking: { 10: 50, 12: 80, 13: 50 },
  events: [
    turnier(200, 'open', 'Open 1', '2027-11-13', '2027-11-15', 'done', [[12, 3000], [13, 1000]], { championId: 12 }),
    turnier(201, 'major', 'Lyon Major', '2028-02-18', '2028-02-23', 'playoffs', [], { field: [12, 10], slots: playoffs(201, { sfa: [12, 10, 12, { fixtureId: 6 }], final: [null, 12, null] }) }),
    turnier(202, 'open', 'Open 2', '2028-03-25', '2028-03-27', 'pending'),
  ],
  // The hub leaves last season's tournaments in here.
  regionEvents: { sam: [REGIONAL], eu: [turnier(220, 'open', 'Open 1', '2027-11-13', '2027-11-15', 'done', [[11], [10]])] },
  duels: { season: 2, sides: [], events: [
    { id: 210, mode: 1, kind: 'open', regionId: 'sam', name: 'RLCS 1v1 Open', startDate: '2028-06-10', endDate: '2028-06-12', stage: 'pending', slots: [], groups: [], placings: [] },
    { id: 211, mode: 1, kind: 'open', regionId: 'eu', name: 'RLCS 1v1 Open', startDate: '2027-12-10', endDate: '2027-12-12', stage: 'done', slots: [], groups: [], placings: [{ place: 1, teamId: null, name: 'Zoé', playerIds: [2] }] },
  ] },
  intl: { nations: [{ id: 90000, national: true, name: 'France', nation: 'France', playerIds: [2] }, { id: 90001, national: true, name: 'Brazil', nation: 'Brazil', playerIds: [6] }], cups: [{ id: 1, name: 'World Cup 2027' }] },
  fixtures: [
    partie(5, { eventId: 200 }, '2027-11-15', 13, 12, [spiel([zeile(4), zeile(5)], [zeile(1, 2), zeile(6)])]),
    partie(6, { eventId: 201 }, '2028-02-22', 12, 10, [spiel([zeile(1, 1), zeile(6, 3)], [zeile(2, 1, 8)])], { mvpId: 6 }),
    partie(7, { wcId: 1 }, '2027-12-20', 90000, 90001, [spiel([zeile(2, 3)], [zeile(6, 1)])]),
    partie(8, { rlhu: 1, eventId: null }, '2028-02-01', 12, 13, [spiel([zeile(1)], [zeile(4, 0)])]),
    partie(9, { kickoff: true, eventId: 201 }, '2028-02-01', 12, 13, [spiel([zeile(1)], [zeile(4, 0)])]),
    { id: 10, eventId: 201, date: '2028-02-23', stage: 'final', homeId: 12, awayId: 11, bestOf: 3, played: false, games: [], homeWins: 0, awayWins: 0 },
  ],
  seasonHistory: [{ season: 1, startDate: '2026-11-14', endDate: '2027-10-13' }],
});

module.exports = { karriere, archiv, turnier, playoffs, KURZ, partie, spiel, zeile, club, ICH };
