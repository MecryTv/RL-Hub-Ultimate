'use strict';
// Stand-in for the hub around addon/ultimate.js, shared by several tests.
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const { aktivieren } = require('../addon/ultimate.js');
const { laufend, ICH } = require('./laufend.js');

const worte = require('../addon/sprachen.json');
const spieler = (s, id) => s.players.find((p) => p.id === id);

// Small stand-in for the hub's engine. Like the real one it changes form, followers, statistics and posts after a series.
function umgebung() {
  const rufe = { geladen: 0, saison: 0 };
  const offen = (s) => s.fixtures.find((f) => !f.played && f.date <= s.currentDate && (f.homeId === s.userTeamId || f.awayId === s.userTeamId)) || null;
  const serie = (s, fx, wir, rand) => {
    rand();
    const daheim = fx.homeId === s.userTeamId, ids = fx.lineups ? [fx.lineups[fx.homeId], fx.lineups[fx.awayId]] : [[ICH, 5, 6], [20, 21, 22]];
    fx.games.push({ homeLines: ids[0].map((id) => ({ id, goals: 1 })), awayLines: ids[1].map((id) => ({ id, goals: 0 })) });
    if (daheim === wir) fx.homeWins++; else fx.awayWins++;
    for (const id of ids.flat()) { const p = spieler(s, id); p.intl = p.intl || { caps: 0, stats: { games: 0 } }; p.intl.stats.games++; }
    if (Math.max(fx.homeWins, fx.awayWins) <= fx.bestOf / 2) return;
    fx.played = true;
    for (const id of ids.flat()) {
      const p = spieler(s, id);
      p.form++; p.followers += 500; p.strengthProgress += 0.1; p.rating += 1; p.potential += 1; p.morale += 5; p.season.games++;
      p.ratingExact = p.rating + 0.5; p.formLossCarry = 1; p.benchedRun = 2; p.duels = { wins: 1 };
    }
    s.news.unshift({ headline: 'hub' });
    s.social.posts.unshift({ id: s.nextId++, text: 'gg' });
    s.social.prompt = { fixtureId: fx.id };
  };
  const engine = {
    advance: (s, rand, wie) => {
      for (let i = 0; i < (wie === 'next' ? 200 : 1); i++) {
        if (offen(s)) return { stopped: 'matchday', fixtureId: offen(s).id };
        s.currentDate = R.plusTage(s.currentDate, 1);
        if (offen(s)) return { stopped: 'matchday', fixtureId: offen(s).id };
        if (s.currentDate >= '2028-09-18') return { stopped: 'season-end' };
      }
      return { stopped: 'day' };
    },
    nextUserSeries: (s) => { s.currentDate = R.plusTage(s.currentDate, rufe.springen || 0); return null; },
    startNextSeason: (s) => { rufe.saison++; s.season++; s.currentDate = '2028-10-01'; s.fixtures = []; return ''; },
    setDayNote: (s, tag, text) => (s.notes = { ...s.notes, [tag]: text }, { ok: true }),
    applyUserResult: (s, fx, r, rand) => { serie(s, fx, r.wir, rand); fx.userPlayed = true; return { seriesOver: fx.played }; },
    simulateFixture: (s, fx, rand) => { while (!fx.played) serie(s, fx, true, rand); },
    simulateNextGame: (s, fx, rand) => { serie(s, fx, true, rand); return fx.games.at(-1); },
    forfeitUserSeries: (s, fx) => { fx.played = fx.forfeited = true; fx.awayWins = 3; return true; },
    handleFor: (name) => name.toLowerCase(), talkBoostFor: () => 2, userLineup: () => [ICH, 5, 6], userSideId: (s) => s.userTeamId,
    grantXp: (s, n) => { spieler(s, ICH).strengthProgress += n / 1000; },
    postTweet: (s, text) => { const p = { id: s.nextId++, date: s.currentDate, kind: 'player', authorId: ICH, text, mine: true }; s.social.posts.unshift(p); (s.social.mine ||= []).unshift(p); return { ok: true }; },
    pushNews: (s, rand, n) => { s.news.unshift(n); },
  };
  const talk = { boostFor: () => 2 };
  const kickoffCalls = { STRATS: ['delay', 'fake'], isLearned: (s, x) => !!(s.kickoffBook.gelernt || []).includes(x), learn: (s, x) => { (s.kickoffBook.gelernt ||= []).push(x); return { ok: true }; } };
  const scorebug = { seiten: () => ({}), specFor: ({ fx }) => ({ header: ['KICK OFF', `BEST OF ${fx.bestOf}`], ...scorebug.seiten(fx) }) };
  const rcon = { gesendet: [], send: (...a) => { rcon.gesendet.push(a); } };
  // Like in the real one, every stored text goes through localize when it is shown. There the hub changes single words in texts it does not know.
  const i18n = { getLanguage: () => rufe.sprache || 'de', localeOf: (l) => l, localize: (text) => `hub: ${text}` };
  const logs = [], gesichert = [];
  return { engine, talk, kickoffCalls, scorebug, rcon, i18n, worte, version: '0.2.0', sichern: (s) => gesichert.push(structuredClone(s)), log: (m) => logs.push(m), logs, gesichert, rufe };
}
function start(aenderung = () => {}) {
  const u = umgebung(), s = laufend();
  aenderung(s, u);
  const ur = { ...u.engine };
  aktivieren(u);
  const tu = (aktion) => u.engine.setDayNote(s, 'rlhu', JSON.stringify(aktion));
  const rand = () => 0.5;
  const weiter = (wie = 'day') => u.engine.advance(s, rand, wie);
  return { ...u, u, ur, s, tu, rand, weiter, plan: () => s.rlhu.plan };
}
// For tests about scrims and showmatches only: no brand ever asks.
const { MARKEN } = require('../addon/marken.js');
const ohnePartner = (x) => { for (const seite of [x.s.rlhu.partner.ich, x.s.rlhu.partner.club]) Object.assign(seite, { angebote: [], pause: Object.fromEntries(Object.keys(MARKEN).map((k) => [k, '2099-01-01'])) }); };
// A request that is accepted in any case.
const sicher = (x, aktion) => { assert.deepEqual(x.tu(aktion), { ok: true }); const e = x.plan().at(-1); e.chance = 100; return e; };

module.exports = { umgebung, start, sicher, ohnePartner, spieler, worte };
