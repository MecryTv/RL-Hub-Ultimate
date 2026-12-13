'use strict';
// Made-up save in the middle of a season, in the hub's format. Today is the day after a major, Open 4 is a month away.
const ICH = 1, MEIN = 12;
const club = (id, name, region, playerIds, extra = {}) => ({ id, name, abbrev: name.slice(0, 3).toUpperCase(), region, logo: `${id}.png`, colors: ['#123456', '#ffffff'], playerIds, lineup: playerIds.slice(0, 3), ...extra });
const spieler = (id, name, teamId, rating, followers = 10000, extra = {}) => ({ id, name, teamId, rating, form: 0, morale: 70, followers, age: 20, nation: 'Germany', retired: false, absence: null, isUser: id === ICH, strengthProgress: 0.5, potential: rating, season: { games: 0 }, ...extra });
const turnier = (id, kind, name, startDate, endDate, stage, extra = {}) => ({ id, kind, name, startDate, endDate, stage, groups: [], standings: [], ...extra });
const zeile = (id, goals = 1) => ({ id, goals, assists: 0, saves: 0, shots: 2 });
let nr = 100;
// Series of the own club against "gegner", me always in it.
const serie = (eventId, date, gegner, ids, stage, wir, sie, bestOf = 1, extra = {}) => ({
  id: nr++, eventId, date, stage, homeId: MEIN, awayId: gegner, bestOf, played: true, userPlayed: true, homeWins: wir, awayWins: sie,
  games: [{ homeLines: [zeile(ICH, 2), zeile(5), zeile(6)], awayLines: ids.map((i) => zeile(i)) }], ...extra,
});

const laufend = () => structuredClone({
  mode: 'player', season: 2, startDate: '2026-10-01', currentDate: '2028-02-23', userTeamId: MEIN, userPlayerId: ICH, economy: 'real', real: true,
  trust: 80, wallet: { balance: 1000 }, nextId: 5000,
  regions: [{ id: 'eu', name: 'Europe' }, { id: 'sam', name: 'South America' }],
  teams: [
    club(MEIN, 'Chamäleons', 'sam', [5, 6, 8, ICH]), club(13, 'Dachse', 'sam', [20, 21, 22]), club(14, 'Eber', 'sam', [23, 24, 25]), club(15, 'Falken', 'sam', [26, 27, 28]),
    club(16, 'Zwei', 'sam', [29]), club(10, 'Adler', 'eu', [30, 31, 32]), club(11, 'Biber', 'eu', [33, 34, 35]),
  ],
  players: [
    spieler(ICH, 'Ich', MEIN, 90, 300000), spieler(5, 'Fünf', MEIN, 80, 20000), spieler(6, 'Sechs', MEIN, 85, 40000), spieler(8, 'Acht', MEIN, 60),
    spieler(20, 'D1', 13, 84), spieler(21, 'D2', 13, 82), spieler(22, 'D3', 13, 80), spieler(23, 'E1', 14, 70), spieler(24, 'E2', 14, 68), spieler(25, 'E3', 14, 66),
    spieler(26, 'F1', 15, 95, 100000), spieler(27, 'F2', 15, 94), spieler(28, 'F3', 15, 93), spieler(29, 'Solo', 16, 50),
    spieler(30, 'A1', 10, 92, 1200000), spieler(31, 'A2', 10, 91, 400000), spieler(32, 'A3', 10, 88, 200000), spieler(33, 'B1', 11, 89, 150000), spieler(34, 'B2', 11, 87), spieler(35, 'B3', 11, 86),
    spieler(40, 'Alt', -2, 99, 900000, { retired: true }), spieler(41, 'Frei', -1, 98),
  ],
  events: [
    turnier(202, 'open', 'Open 3', '2028-01-29', '2028-01-31', 'done', { field: [MEIN, 13, 14, 15, 16], standings: [{ teamId: 13, placement: 1 }, { teamId: MEIN, placement: 2 }] }),
    turnier(203, 'major', 'Lyon Major', '2028-02-18', '2028-02-22', 'done', { field: [MEIN, 13, 10, 11], standings: [{ teamId: 10, placement: 1 }, { teamId: MEIN, placement: 3 }] }),
    turnier(204, 'open', 'Open 4', '2028-03-25', '2028-03-27', 'groups', { field: [MEIN, 13, 15, 14, 16], groups: [{ prefix: 'A', seeds: [MEIN, 13, 15] }, { prefix: 'B', seeds: [14, 16] }] }),
    turnier(205, 'open', 'Open 5', '2028-04-08', '2028-04-10', 'pending'),
    turnier(206, 'worlds', 'World Championship', '2028-09-13', '2028-09-18', 'pending'),
  ],
  duels: { season: 2, events: [
    { id: 301, kind: 'open', mode: 1, regionId: 'sam', name: 'RLCS 1v1 Open', startDate: '2028-03-04', endDate: '2028-03-06', stage: 'pending' },
    { id: 302, kind: 'open', mode: 1, regionId: 'eu', name: 'RLCS 1v1 Open', startDate: '2028-03-10', endDate: '2028-03-12', stage: 'pending' },
    { id: 303, kind: 'finals', mode: 1, regionId: null, name: 'RLCS 1v1 World Championship', startDate: '2028-09-14', endDate: '2028-09-16', stage: 'pending' },
  ] },
  intl: { cups: [{ name: 'World Cup', startDate: '2028-07-01', endDate: '2028-07-03', stage: 'pending' }] },
  fixtures: [
    serie(202, '2028-01-30', 13, [20, 21, 22], 'group', 1, 0), serie(203, '2028-02-21', 10, [30, 31, 32], 'semi', 1, 2, 3),
    { id: 99, eventId: 204, date: '2028-03-25', stage: 'group', homeId: MEIN, awayId: 13, bestOf: 1, played: false, games: [], homeWins: 0, awayWins: 0 },
  ],
  seasonHistory: [{ season: 1, events: [{ id: 250, mode: 1 }], fixtures: [
    serie(150, '2027-02-01', 10, [30, 31, 32], 'final', 1, 0), { ...serie(null, '2027-06-14', 11, [33], 'semi', 0, 1), duelId: 250 },
  ] }],
  inbox: [], news: [], social: { posts: [], prompt: null }, kickoffBook: {},
});

module.exports = { laufend, ICH, MEIN, spieler };
