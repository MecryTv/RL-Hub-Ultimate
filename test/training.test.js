'use strict';
// Training matches through the hub's Kick Off (W-0023), with small stand-ins for the hub's kickoff and engine modules.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { aktivieren } = require('../addon/training.js');
const { erstelle } = require('../addon/training-daten.js');
const W = require('../addon/training-werte.js');
const { BOTNAMEN, wappenId, TITEL, TITEL_ID } = require('../addon/training-teams.js');
const worte = require('../addon/sprachen.json');

// The world Kick Off starts from: three clubs with three players each.
const welt = () => ({
  teams: [1, 2, 3].map((id) => ({ id, name: `Club ${id}`, region: 'eu', playerIds: [id * 10 + 1, id * 10 + 2, id * 10 + 3] })),
  players: [1, 2, 3].flatMap((id) => [1, 2, 3].map((n) => ({ id: id * 10 + n, name: `P${id}${n}`, teamId: id, rating: 80, form: 0 }))),
});
// Kick Off's createMatch as far as the training relies on it: a custom home club, lineups cut to teamSize.
function kickoffStandIn() {
  return {
    createMatch(base, opts, id) {
      const st = JSON.parse(JSON.stringify(base));
      if (opts.home === 'custom' && opts.away === 'custom') return { ok: false, error: 'Pick two different clubs.' };
      const club = (x) => (x === 'custom' ? null : st.teams.find((t) => t.id === x));
      let home = club(opts.home), away = club(opts.away);
      if (opts.home === 'custom') { home = { id: 900, name: 'Custom', region: 'eu', playerIds: [] }; st.teams.push(home); }
      if (!home || !away) return { ok: false, error: 'Pick two clubs first.' };
      const n = Number(opts.teamSize) || 3;
      const ids = (liste) => liste.map((x) => { if (x !== 'me') return x; st.players.push({ id: 999, name: opts.me.name, rating: opts.me.rating, form: 0, teamId: home.id }); return 999; });
      home.playerIds = ids(opts.lineups.home); away.playerIds = ids(opts.lineups.away);
      home.lineup = home.playerIds.slice(0, n); away.lineup = away.playerIds.slice(0, n);
      st.userTeamId = home.id; st.userPlayerId = 999; st.kickoff = { kits: {}, matchLength: opts.matchLength, boost: opts.boost };
      const fx = { id, kickoff: true, homeId: home.id, awayId: away.id, bestOf: Number(opts.bestOf) || 5, teamSize: n, played: false, games: [], lineups: { [home.id]: home.lineup.slice(), [away.id]: away.lineup.slice() } };
      st.fixtures = [fx];
      return { ok: true, state: st, fixtureId: id };
    },
  };
}
function engineStandIn() {
  return {
    effRating: (p) => Math.max(40, Math.min(99, p.rating + (p.form || 0))),
    botRating: (r, st) => Math.max(40, Math.round(r * 0.5 + 33)),
    // The goal banner takes a player's best title.
    bestTitle: (p) => ({ id: 'RLCS_2026_World_Champion', text: '', display: 'RLCS 2022-23 World Champion' }),
    matchTitleLines: (st, ids) => ids.map((id) => st.players.find((p) => p.id === id)).filter(Boolean)
      .map((p) => (p.id === st.userPlayerId ? '@you\tID_YOU\tYOU' : `${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '')}\tRLCS_2026_World_Champion\tRLCS 2026 World Champion`)),
    applyUserResult(st, fx, res) {
      if (res.verweigern) return { error: 'refused' };
      fx.games.push([res.teamGoals, res.oppGoals]);
      fx.homeWins = fx.games.filter(([x, y]) => x > y).length; fx.awayWins = fx.games.length - fx.homeWins;
      const sieg = fx.games.filter(([a, b]) => a > b).length, n = Math.ceil(fx.bestOf / 2);
      if (sieg >= n || fx.games.length - sieg >= n) fx.played = true;
      return { ok: true, games: fx.games.length };
    },
  };
}
function aufbau(t, { rl = { '1v1': { rl: 3, stufe: 0 } }, playerBots, extra, zufall = () => 0.4 } = {}) {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'rlhu-training-'));
  t.after(() => fs.rmSync(ordner, { recursive: true, force: true }));
  const daten = erstelle({ fs, path, datei: path.join(ordner, 'training.json'), jetzt: () => new Date('2026-12-21T18:00:00Z'), zufall: () => 0.4 });
  const d = daten.laden(); daten.einrichten(d, rl); daten.speichern(d);
  const kickoff = kickoffStandIn(), engine = engineStandIn(), gesendet = [], logs = [];
  const orig = { createMatch: kickoff.createMatch, effRating: engine.effRating, botRating: engine.botRating, applyUserResult: engine.applyUserResult, matchTitleLines: engine.matchTitleLines, bestTitle: engine.bestTitle };
  const i18n = { sprache: 'de', getLanguage: () => i18n.sprache };
  // The hub's score line writes layout.json with one picture per bot tactic.
  const scorebug = { render: async (o) => { const lay = { matchId: String(o.spec.matchId), tactics: { w: 620, h: 84, gap: 10, files: { attacking: 'tactic-attacking.png' } } }; fs.writeFileSync(path.join(o.dir, 'layout.json'), JSON.stringify(lay)); return lay; } };
  const t1 = aktivieren({ kickoff, engine, scorebug, titles: { keyOf: (n) => String(n).toLowerCase().replace(/[^a-z0-9]+/g, '') }, i18n, worte, daten, fenster: { senden: (x) => gesendet.push(x) }, playerBots, log: (m) => logs.push(m), jetzt: () => new Date('2026-12-21T18:00:00Z'), zufall, ...extra });
  return { kickoff, engine, scorebug, i18n, ordner, daten, gesendet, logs, orig, kanal: t1, stand: () => daten.laden() };
}
const kickoffOpts = { home: 2, away: 3, lineups: { home: ['me', 21, 22], away: [31, 32, 33] }, me: { name: 'Ich', rating: 75 }, control: 'me', teamSize: 3, bestOf: 5 };

test('pass-through: a plain Kick Off and career bots stay exactly as they were', (t) => {
  const a = aufbau(t);
  assert.deepEqual(a.kickoff.createMatch(welt(), kickoffOpts, 7), a.orig.createMatch(welt(), kickoffOpts, 7));
  const p = { id: 31, rating: 88, form: 2 };
  assert.equal(a.engine.effRating(p), a.orig.effRating(p));
  assert.equal(a.engine.botRating(80, {}), a.orig.botRating(80, {}));
  const r = a.kickoff.createMatch(welt(), { ...kickoffOpts, bestOf: 1 }, 8), fx = r.state.fixtures[0];
  assert.deepEqual(a.engine.applyUserResult(r.state, fx, { teamGoals: 2, oppGoals: 1 }), { ok: true, games: 1 });
  assert.equal(a.stand().spiele.length, 0, 'nothing booked for a plain Kick Off');
});

test('1v2: one player on our side, two bots on theirs', (t) => {
  const a = aufbau(t);
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v2' }, bestOf: 1 }, 9);
  assert.equal(r.ok, true);
  const st = r.state, fx = st.fixtures[0], heim = st.teams.find((x) => x.id === fx.homeId), gast = st.teams.find((x) => x.id === fx.awayId);
  assert.deepEqual(heim.lineup, [st.userPlayerId]);
  assert.equal(gast.lineup.length, 2);
  assert.deepEqual(fx.lineups[fx.awayId], gast.lineup);
  assert.equal(fx.teamSize, 1);
  assert.deepEqual(fx.rlhuTraining, { format: '1v2' });
});

test('the bots get the strength the assessor asks for, team mates play at the estimate', (t) => {
  const a = aufbau(t, { rl: { '2v2': { rl: 3, stufe: 0 } } });
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '2v1' }, bestOf: 1 }, 10);
  const st = r.state, fx = st.fixtures[0], heim = st.teams.find((x) => x.id === fx.homeId), gast = st.teams.find((x) => x.id === fx.awayId);
  const f = a.stand().formate['2v1'];
  assert.equal(f.s, 11, '2v1 starts two steps above 2v2 (Starter III)');
  const spieler = (id) => st.players.find((p) => p.id === id);
  const mit = heim.lineup.find((id) => id !== st.userPlayerId);
  assert.equal(a.engine.botRating(a.engine.effRating(spieler(gast.lineup[0])), st), W.rating(W.gegner(f)));
  assert.equal(a.engine.botRating(a.engine.effRating(spieler(mit)), st), W.rating(f.s));
});

test('booking: a finished training match moves the estimate and the window hears of it', (t) => {
  const a = aufbau(t);
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 1 }, 11), fx = r.state.fixtures[0];
  const vorher = a.stand().formate['1v1'].s;
  a.engine.applyUserResult(r.state, fx, { teamGoals: 3, oppGoals: 1, players: [{ name: 'Me', me: true, goals: 3 }] });
  const nachher = a.stand();
  assert.ok(nachher.formate['1v1'].s > vorher);
  assert.deepEqual(nachher.spiele[0].tore, [3, 1]);
  assert.ok(a.gesendet.at(-1).formate['1v1']);
});

test('a series is booked once, with all its goals', (t) => {
  const a = aufbau(t);
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 3 }, 12), fx = r.state.fixtures[0];
  a.engine.applyUserResult(r.state, fx, { teamGoals: 2, oppGoals: 1 });
  assert.equal(a.stand().spiele.length, 0);
  a.engine.applyUserResult(r.state, fx, { teamGoals: 1, oppGoals: 3 });
  a.engine.applyUserResult(r.state, fx, { teamGoals: 4, oppGoals: 0 });
  assert.equal(a.stand().spiele.length, 1);
  assert.deepEqual(a.stand().spiele[0].tore, [7, 4]);
});

test('no result: the match is listed as abandoned once the next one starts, the estimate stays', (t) => {
  const a = aufbau(t);
  a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 1 }, 13);
  const s = a.stand().formate['1v1'].s;
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 1 }, 14);
  assert.equal(r.ok, true);
  const d = a.stand();
  assert.equal(d.spiele[0].abgebrochen, true);
  assert.equal(d.formate['1v1'].s, s);
});

test('the console channel: known requests only', (t) => {
  const a = aufbau(t);
  assert.equal(a.kanal.empfangen('rlhu-training:{"art":"laden"}'), true);
  assert.ok(a.gesendet.at(-1).formate);
  assert.equal(a.kanal.empfangen('rlhu-training:{"art":"einrichten","rl":{"2v2":{"rl":5,"stufe":2}}}'), true);
  assert.equal(a.stand().formate['2v2'].s, 17);
  for (const x of ['rlhu-training:{"art":"boese"}', 'rlhu-training:{kaputt', 'something else', 'rlhu-training:{"art":"einrichten","rl":"x"}']) assert.equal(a.kanal.empfangen(x), false, x);
});

test('a hub without one of the four functions: a clear error, nothing hooked', () => {
  const daten = { laden: () => ({ v: 1, rl: {}, formate: {}, spiele: [] }) };
  for (const [teil, fehlt] of [['kickoff', 'createMatch'], ['engine', 'effRating'], ['engine', 'botRating'], ['engine', 'applyUserResult']]) {
    const kickoff = kickoffStandIn(), engine = engineStandIn();
    delete ({ kickoff, engine })[teil][fehlt];
    assert.throws(() => aktivieren({ kickoff, engine, daten, fenster: { senden() {} }, log() {} }), { message: `training: this hub has no ${teil}.${fehlt}` });
  }
});

// ---- Fixes after the final review ----
test('review C1: after a training match without a result, career and Kick Off bots are untouched', (t) => {
  const a = aufbau(t);
  a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v2' }, bestOf: 1 }, 20);
  // No result arrives. Later a career match asks for its bots: player 11 is also one of the training's opponents.
  for (const p of [{ id: 11, rating: 50, form: 0 }, { id: 99, rating: 90, form: 3 }]) {
    assert.equal(a.engine.botRating(a.engine.effRating(p), { difficulty: 'beginner' }), a.orig.botRating(a.orig.effRating(p), { difficulty: 'beginner' }));
  }
  assert.equal(a.engine.botRating(80, {}), a.orig.botRating(80, {}));
  assert.deepEqual(a.kickoff.createMatch(welt(), kickoffOpts, 21), a.orig.createMatch(welt(), kickoffOpts, 21));
  assert.equal(a.engine.botRating(80, {}), a.orig.botRating(80, {}), 'a plain Kick Off after it too');
});

test('review I1: the rank chosen on the page goes with the start, so the 1v2 starts from it', (t) => {
  const a = aufbau(t, { rl: {} });
  a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v2', rl: { '1v1': { rl: 4, stufe: 2 } } }, bestOf: 1 }, 22);
  const d = a.stand();
  assert.equal(d.formate['1v1'].s, 14);
  assert.equal(d.formate['1v2'].s, 12);
});

test('review I2: a store that cannot write never breaks the hub', (t) => {
  const a = aufbau(t);
  a.daten.speichern = () => { throw Object.assign(new Error('EPERM'), { code: 'EPERM' }); };
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 1 }, 23);
  assert.equal(r.ok, false);
  assert.equal(a.engine.botRating(80, {}), a.orig.botRating(80, {}), 'no training match is running');
  assert.doesNotThrow(() => a.kanal.empfangen('rlhu-training:{"art":"einrichten","rl":{"1v1":{"rl":1,"stufe":0}}}'));
  assert.ok(a.logs.some((m) => /EPERM/.test(m)));
});

test('review I2: a booking that fails leaves the result flow of the hub alone', (t) => {
  const a = aufbau(t);
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 1 }, 24), fx = r.state.fixtures[0];
  a.daten.buchen = () => { throw new Error('kaputt'); };
  assert.deepEqual(a.engine.applyUserResult(r.state, fx, { teamGoals: 1, oppGoals: 0 }), { ok: true, games: 1 });
  assert.ok(a.logs.some((m) => /kaputt/.test(m)));
});

test('review M5: free agents (no club) are never picked as players', (t) => {
  const a = aufbau(t);
  const w = welt();
  w.players.unshift({ id: 1, name: 'Free', teamId: -1, rating: 70, form: 0 });
  const r = a.kickoff.createMatch(w, { rlhuTraining: { format: '1v2' }, bestOf: 1 }, 25);
  assert.equal(r.ok, true);
  assert.ok(!r.state.teams.some((x) => (x.lineup || []).includes(1)));
});

test('review I2: a store that cannot be read on "laden" keeps the data it has, nothing is thrown', (t) => {
  const a = aufbau(t);
  a.daten.laden = () => { throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' }); };
  assert.doesNotThrow(() => a.kanal.empfangen('rlhu-training:{"art":"laden"}'));
  assert.ok(a.gesendet.at(-1).formate['1v1'], 'the window still gets the data from before');
  assert.ok(a.logs.some((m) => /EBUSY/.test(m)));
});

test('own teams, crests and bot names instead of real clubs and pros', (t) => {
  const a = aufbau(t, { rl: { '2v2': { rl: 3, stufe: 0 } } });
  const w = welt(), vorher = JSON.stringify(w);
  const r = a.kickoff.createMatch(w, { rlhuTraining: { format: '2v2' }, bestOf: 1 }, 30);
  const st = r.state, fx = st.fixtures[0], team = (id) => st.teams.find((x) => x.id === id), spieler = (id) => st.players.find((p) => p.id === id);
  const heim = team(fx.homeId), gast = team(fx.awayId);
  assert.deepEqual([heim.name, heim.abbrev, heim.logo], ['Ultimate Training', 'UTR', `custom:${wappenId('heim')}`]);
  // 2v2 starts at Starter I with test matches, so the bots play at Starter: the Starter team.
  assert.deepEqual([gast.name, gast.abbrev, gast.logo], ['Starter Squad', 'STR', `custom:${wappenId('starter')}`]);
  const bots = [...heim.lineup, ...gast.lineup].filter((id) => id !== st.userPlayerId).map((id) => spieler(id).name);
  assert.equal(bots.length, 3);
  assert.ok(bots.every((n) => BOTNAMEN.includes(n)), bots.join());
  assert.equal(new Set(bots).size, 3);
  assert.equal(spieler(st.userPlayerId).name, 'Me');
  assert.equal(JSON.stringify(w), vorher, 'the world itself keeps its clubs and players');
});

test('a training match shows no bot tactic in the score line, any other match keeps it', async (t) => {
  const a = aufbau(t);
  a.kickoff.createMatch(welt(), kickoffOpts, 7);
  assert.deepEqual((await a.scorebug.render({ dir: a.ordner, spec: { matchId: 7 } })).tactics.files, { attacking: 'tactic-attacking.png' });
  a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 1 }, 8);
  await a.scorebug.render({ dir: a.ordner, spec: { matchId: 8 } });
  const lay = JSON.parse(fs.readFileSync(path.join(a.ordner, 'layout.json'), 'utf8'));
  assert.deepEqual(lay.tactics, { w: 620, h: 84, gap: 10, files: {} });
});

test('own bot titles in the game instead of RLCS titles: by the tier each bot plays at, in the hub language, English in Arabic', (t) => {
  const a = aufbau(t, { rl: { '2v2': { rl: 2, stufe: 2 } } });
  // A placed 2v2 at 8.8: the team mate plays at 8.8 (Talent), the opponents at 9.1 (Starter).
  const d = a.daten.laden(); Object.assign(a.daten.format(d, '2v2'), { s: 8.8, tests: 0 }); a.daten.speichern(d);
  a.kanal.empfangen('rlhu-training:{"art":"laden"}');
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '2v2' }, bestOf: 1 }, 30);
  const st = r.state, fx = st.fixtures[0], team = (id) => st.teams.find((x) => x.id === id), spieler = (id) => st.players.find((p) => p.id === id);
  const ids = [...team(fx.homeId).lineup, ...team(fx.awayId).lineup], key = (id) => spieler(id).name.toLowerCase();
  const zeilen = a.engine.matchTitleLines(st, ids), zeile = (id) => zeilen.find((z) => z.startsWith(`${key(id)}\t`)).split('\t');
  assert.ok(zeilen.includes('@you\tID_YOU\tYOU'));
  assert.equal(zeilen.length, 4, 'one line per player, no RLCS line left for the bots');
  const mit = team(fx.homeId).lineup.find((id) => id !== st.userPlayerId), gegner = team(fx.awayId).lineup;
  assert.equal(zeile(mit)[1], TITEL_ID[2]);
  assert.ok(TITEL[2].map((x) => worte[x].de).includes(zeile(mit)[2]), zeile(mit)[2]);
  for (const id of gegner) { assert.equal(zeile(id)[1], TITEL_ID[3]); assert.ok(TITEL[3].map((x) => worte[x].de).includes(zeile(id)[2])); }
  a.i18n.sprache = 'ar';
  assert.ok(TITEL[3].includes(a.engine.matchTitleLines(st, ids).find((z) => z.startsWith(`${key(gegner[0])}\t`)).split('\t')[2]));
  const ko = a.kickoff.createMatch(welt(), kickoffOpts, 7);
  assert.deepEqual(a.engine.matchTitleLines(ko.state, [21, 31]), a.orig.matchTitleLines(ko.state, [21, 31]), 'a Kick Off match keeps the hub titles');
});

test('a Bo3 won by games counts as a win even with fewer goals, and its length is booked', (t) => {
  const a = aufbau(t, { rl: { '1v1': { rl: 3, stufe: 0 } } });
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 3 }, 40), fx = r.state.fixtures[0];
  for (const [x, y] of [[0, 5], [1, 0], [2, 1]]) a.engine.applyUserResult(r.state, fx, { teamGoals: x, oppGoals: y, players: [] });
  const e = a.stand().spiele[0];
  assert.deepEqual([e.tore, e.sieg, e.bestOf], [[3, 6], true, 3]);
  assert.equal(e.fx, 40, 'the entry knows its match');
});

test('the console channel: a reset starts a format again from its real rank and the window hears of it', (t) => {
  const a = aufbau(t, { rl: { '2v2': { rl: 5, stufe: 2 } } });
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '2v2' }, bestOf: 1 }, 50), fx = r.state.fixtures[0];
  a.engine.applyUserResult(r.state, fx, { teamGoals: 3, oppGoals: 1, players: [] });
  assert.equal(a.stand().formate['2v2'].spiele, 1);
  assert.equal(a.kanal.empfangen('rlhu-training:{"art":"zuruecksetzen","format":"2v2"}'), true);
  const f = a.stand().formate['2v2'];
  assert.deepEqual([f.s, f.tests, f.spiele], [17, 3, 0]);
  assert.equal(a.gesendet.at(-1).formate['2v2'].tests, 3);
  assert.equal(a.kanal.empfangen('rlhu-training:{"art":"zuruecksetzen","format":"1v2"}'), false, 'uneven formats have no placement');
});

test('review M4: a result the hub refuses adds no goals to the training match', (t) => {
  const a = aufbau(t, { rl: { '1v1': { rl: 3, stufe: 0 } } });
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 3 }, 60), fx = r.state.fixtures[0];
  a.engine.applyUserResult(r.state, fx, { teamGoals: 1, oppGoals: 0, players: [] });
  // The hub refuses this one (it answers { error }), so its goals must not count.
  a.engine.applyUserResult(r.state, fx, { teamGoals: 9, oppGoals: 0, players: [], verweigern: true });
  a.engine.applyUserResult(r.state, fx, { teamGoals: 1, oppGoals: 0, players: [] });
  assert.deepEqual(a.stand().spiele[0].tore, [2, 0]);
});

test('review M6: a hub without the kickoff module gives the clear message', () => {
  assert.throws(() => aktivieren({ kickoff: null, engine: engineStandIn(), daten: {}, fenster: {}, log() {} }), /this hub has no kickoff\.createMatch/);
});

test('review M13: an invalid rank from the window is refused, not taken as "I don\'t know"', (t) => {
  const a = aufbau(t, { rl: { '1v1': { rl: 3, stufe: 0 } } });
  a.kanal.empfangen('rlhu-training:{"art":"einrichten","rl":{"1v1":{"rl":9,"stufe":0},"2v2":null}}');
  const d = a.stand();
  assert.deepEqual(d.rl['1v1'], { rl: 3, stufe: 0 }, 'the invalid 1v1 rank changes nothing');
  assert.equal(d.rl['2v2'], null, 'an explicit "I don\'t know" stays');
});

test('final #2: a reset with a new rank starts the format from that rank', (t) => {
  const a = aufbau(t, { rl: { '2v2': { rl: 5, stufe: 2 } } });
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '2v2' }, bestOf: 1 }, 51), fx = r.state.fixtures[0];
  a.engine.applyUserResult(r.state, fx, { teamGoals: 3, oppGoals: 1, players: [] });
  a.kanal.empfangen('rlhu-training:{"art":"zuruecksetzen","format":"2v2","rl":{"rl":2,"stufe":0}}');
  const d = a.stand();
  assert.deepEqual([d.formate['2v2'].s, d.formate['2v2'].tests, d.rl['2v2']], [6, 3, { rl: 2, stufe: 0 }]);
});

test('final #5: a series keeps the player\'s numbers of all its games and his best single game', (t) => {
  const a = aufbau(t, { rl: { '1v1': { rl: 3, stufe: 0 } } });
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 3 }, 52), fx = r.state.fixtures[0];
  const ich = (goals, shots) => [{ me: true, name: 'Ich', goals, shots, saves: 1, assists: 0, score: 300 }];
  for (const [x, y, g, s] of [[3, 0, 3, 5], [0, 2, 0, 2], [2, 1, 2, 4]]) a.engine.applyUserResult(r.state, fx, { teamGoals: x, oppGoals: y, players: ich(g, s) });
  const e = a.stand().spiele[0];
  assert.deepEqual(e.ich, { goals: 5, shots: 11, saves: 3, assists: 0, score: 900 });
  assert.deepEqual([e.partien, e.besteTore, e.meisteTore], [3, 3, 3]);
});

test('the goal banner shows our training title for training bots, the hub title for everybody else', (t) => {
  const a = aufbau(t, { rl: { '2v2': { rl: 2, stufe: 2 } } });
  const d = a.daten.laden(); Object.assign(a.daten.format(d, '2v2'), { s: 8.8, tests: 0 }); a.daten.speichern(d);
  a.kanal.empfangen('rlhu-training:{"art":"laden"}');
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '2v2' }, bestOf: 1 }, 31);
  const st = r.state, fx = st.fixtures[0], gegner = st.players.find((p) => p.id === st.teams.find((x) => x.id === fx.awayId).lineup[0]);
  const titel = a.engine.bestTitle(gegner);
  assert.equal(titel.id, TITEL_ID[3]);
  assert.ok(TITEL[3].map((x) => worte[x].de).includes(titel.text), titel.text);
  assert.equal(titel.display, titel.text);
  const echt = welt().players[0];
  assert.deepEqual(a.engine.bestTitle(echt), a.orig.bestTitle(echt), 'a world player keeps his title');
});

// ---- Special matches (W-0025 to W-0028) ----
// A store with a placed 1v1 and 2v2 at 10; the window sends its requests as text.
function mehr(t, dazu = {}, mit) {
  const a = aufbau(t, { ...mit, rl: { '1v1': { rl: 3, stufe: 0 }, '2v2': { rl: 3, stufe: 0 }, '3v3': null } });
  const d = a.daten.laden();
  for (const k of ['1v1', '2v2']) Object.assign(a.daten.format(d, k), { s: 10, u: 1, tests: 0, testErg: [true, false, true], spiele: 3 });
  Object.assign(d, dazu);
  a.daten.speichern(d);
  const sag = (x) => a.kanal.empfangen(`rlhu-training:${JSON.stringify(x)}`);
  sag({ art: 'laden' });
  let id = 100;
  const start = (format, art, opts = {}) => {
    const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format, ...(art && { art }) }, bestOf: 1, matchLength: 'FiveMinutes', ...opts }, ++id);
    if (!r.ok) return r;
    const st = r.state, fx = st.fixtures[0], team = (x) => st.teams.find((y) => y.id === x), gast = team(fx.awayId), bots = gast.lineup.map((x) => st.players.find((p) => p.id === x));
    return { ...r, st, fx, gast, bots, staerke: a.engine.botRating(a.engine.effRating(bots[0]), st), ende: (...spiele) => { for (const [x, y] of spiele) a.engine.applyUserResult(st, fx, { teamGoals: x, oppGoals: y, players: [{ me: true, name: 'Ich', goals: x, shots: 5, saves: 1, assists: 0, score: 300 }] }); } };
  };
  return { ...a, sag, start };
}
const step = (s) => W.rating(s);

// As in the hub: the name decides which bot plays, unless it cannot reach the strength. Here ten bots share all names.
const botVon = ({ name }) => `bot${BOTNAMEN.indexOf(name) % 10}`;
const BOTS = { playerStrength: (p, staerke) => (staerke > 100 ? null : { id: botVon(p) }) };
const seiten = (r) => [r.fx.homeId, r.fx.awayId].map((tid) => r.st.teams.find((x) => x.id === tid).lineup.filter((x) => x !== r.st.userPlayerId).map((x) => r.st.players.find((p) => p.id === x)));

test('other team mates and other opponents in every match: nobody from the last matches, nor the bot behind him', (t) => {
  for (const [format, davor] of [['1v1', [0, 6]], ['2v2', [3, 3]], ['3v3', [2, 1]]]) { // 3v3 takes five of the ten bots
    let x = 7;
    const zufall = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 2 ** 32; };
    const a = mehr(t, {}, { playerBots: BOTS, zufall }), war = [[], []], alle = [new Set(), new Set()];
    for (let i = 0; i < 24; i++) {
      const r = a.start(format, format !== '3v3' && i % 5 === 4 ? 'handicap' : undefined), zwei = seiten(r);
      assert.equal(new Set(zwei.flat().map((p) => p.name)).size, zwei.flat().length, 'no name twice in a match');
      assert.equal(new Set(zwei.flat().map(botVon)).size, zwei.flat().length, 'nor a bot, also not on the other side');
      zwei.forEach((bots, s) => {
        const jetzt = bots.map(botVon), letzte = war[s].slice(-davor[s]).flat();
        assert.ok(bots.every((p) => BOTNAMEN.includes(p.name)));
        assert.equal(new Set(jetzt).size, jetzt.length);
        assert.ok(!jetzt.some((x) => letzte.includes(x)), `${format} ${i}: ${jetzt} after ${letzte}`);
        war[s].push(jetzt);
        jetzt.forEach((x) => alle[s].add(x));
      });
      if (i % 3) r.ende([2, 1]); // every third match ends without a result
    }
    assert.deepEqual(alle.map((x) => x.size), [format === '1v1' ? 0 : 10, 10], `${format}: all of them take their turn`);
    assert.ok(Object.values(a.stand().zuletzt).every((x) => x.length <= 6));
  }
});

test('without the hub list of bots the names alone change', (t) => {
  for (const playerBots of [null, { playerStrength: () => null }, { playerStrength: () => { throw new Error('broken'); } }]) {
    const a = mehr(t, {}, { playerBots });
    let davor = [[], []];
    for (let i = 0; i < 8; i++) {
      const namen = seiten(a.start('2v2')).map((bots) => bots.map((p) => p.name));
      assert.equal(new Set(namen.flat()).size, 3);
      namen.forEach((x, s) => assert.ok(!x.some((n) => davor[s].includes(n))));
      davor = namen;
    }
  }
});

test('a cup from the window: a Bo3 against the drawn team, the next round after a win, the same round again after no result', (t) => {
  const a = mehr(t);
  assert.equal(a.start('1v1', 'cup').ok, false, 'no cup yet');
  assert.equal(a.sag({ art: 'cup', format: '1v1' }), true);
  const gegner = a.gesendet.at(-1).cup.runden[0][1];
  let r = a.start('1v1', 'cup');
  assert.deepEqual([r.gast.name, r.gast.logo], [W.TEAMS[gegner].name, `custom:${wappenId(gegner)}`]);
  assert.equal(r.fx.bestOf, 3, 'whatever the window asked for');
  assert.equal(r.staerke, step(9.5));
  r = a.start('1v1', 'cup');
  assert.equal(a.stand().spiele[0].abgebrochen, true);
  assert.equal(r.gast.name, W.TEAMS[gegner].name);
  r.ende([1, 0], [0, 4], [2, 1]);
  const d = a.stand();
  assert.equal(d.cup.runden.length, 2);
  assert.deepEqual(d.cup.ergebnisse[0][0], [2, 1], 'games, not goals');
  assert.equal(d.spiele[0].gegner, gegner, 'the list knows the team');
  assert.equal(a.start('1v1', 'cup').staerke, step(d.formate['1v1'].s + 0.2));
});

test('a running cup is not replaced by a new one, giving up makes room', (t) => {
  const a = mehr(t);
  a.sag({ art: 'cup', format: '1v1' });
  assert.equal(a.sag({ art: 'cup', format: '2v2' }), false);
  assert.equal(a.stand().cup.format, '1v1');
  assert.equal(a.sag({ art: 'cupEnde' }), true);
  assert.equal(a.stand().cup, undefined);
  assert.equal(a.sag({ art: 'cup', format: '2v2' }), true);
  for (const format of ['3v3', '1v2', 'x']) { a.sag({ art: 'cupEnde' }); assert.equal(a.sag({ art: 'cup', format }), false, `${format} has no placement`); }
});

test('a session from the window: only with a focus of the format, four matches with their strengths', (t) => {
  const a = mehr(t);
  assert.equal(a.sag({ art: 'einheit', format: '1v1', schwerpunkt: 'zusammenspiel' }), false);
  assert.equal(a.sag({ art: 'einheit', format: '1v1', schwerpunkt: 'abwehr' }), true);
  assert.equal(a.sag({ art: 'einheit', format: '2v2', schwerpunkt: 'abwehr' }), false, 'one session at a time');
  for (let i = 0; i < 4; i++) { const s = a.stand().formate['1v1'].s, r = a.start('1v1', 'einheit'); assert.equal(r.staerke, step(s + [-1, 0.3, 0.3, 0.6][i])); r.ende([2, 1]); }
  assert.equal(a.stand().einheit.fertig, true);
  assert.equal(a.start('1v1', 'einheit').ok, false);
  assert.equal(a.sag({ art: 'einheit', format: '2v2', schwerpunkt: 'zusammenspiel' }), true, 'a finished one makes room');
  assert.equal(a.sag({ art: 'einheitEnde' }), true);
  assert.equal(a.stand().einheit, undefined);
});

test('the weekly exam: ten minutes one rank above, the rank stays, once a week', (t) => {
  const a = mehr(t), r = a.start('1v1', 'pruefung', { bestOf: 5, boost: 'UnlimitedBoost' });
  assert.deepEqual([r.st.kickoff.matchLength, r.st.kickoff.boost, r.fx.bestOf], ['TenMinutes', 'NormalBoost', 1]);
  assert.equal(r.staerke, step(13));
  assert.equal(r.gast.name, 'Playmaker Lab');
  r.ende([2, 1]);
  const d = a.stand();
  assert.equal(d.formate['1v1'].s, 10);
  assert.ok(d.spiele[0].ohneRang && d.abzeichen.pruefung);
  assert.equal(a.start('1v1', 'pruefung').ok, false);
});

test('the earlier self and the handicap: their strength, and an ordinary match stays as it was', (t) => {
  const a = mehr(t, { tage: { '2026-12-10': { n: 1, s: 1, r: { '1v1': 7 } } } });
  const r = a.start('1v1', 'frueher');
  assert.equal(r.staerke, step(7));
  r.ende([4, 1]);
  assert.equal(a.stand().formate['1v1'].s, 10);
  const h = a.start('1v1', 'handicap');
  assert.equal(h.staerke, step(9));
  h.ende([2, 1]);
  assert.ok(a.stand().formate['1v1'].s > 10 && a.stand().spiele[0].art === 'handicap');
  const n = a.start('1v1', null, { bestOf: 3 });
  assert.deepEqual(n.fx.rlhuTraining, { format: '1v1' });
  assert.equal(n.fx.bestOf, 3);
  assert.equal(a.start('1v1', 'quatsch').ok, false, 'an unknown kind starts nothing');
});

test('the strength never leaves the ladder', (t) => {
  const a = mehr(t), d = a.stand();
  d.formate['1v1'].s = 21.5; d.formate['2v2'].s = 0.2; a.daten.speichern(d); a.sag({ art: 'laden' });
  assert.equal(a.start('1v1', 'pruefung').staerke, step(21.99));
  assert.equal(a.start('2v2', 'handicap').staerke, step(0));
});

// ---- Recordings (W-0030) ----
function mitAufnahmen(t, dazu) {
  const gesendet = [], uhren = [], gezeigt = [], gesammelt = [];
  let antwort = { ok: true, startet: false };
  const rcon = { send: async (b) => { gesendet.push(b); return 'ok'; } };
  const aufnahmen = {
    befehle: (liste, lauf) => [...liste, `lauf ${lauf ? `${lauf.fixtureId} ${lauf.key} ${lauf.partien || 0}` : '-'}`],
    einsammeln: (d, lauf, letzte) => { gesammelt.push([lauf, letzte && letzte.key]); const e = d.spiele.find((x) => letzte && x.key === letzte.key); if (!e || e.aufnahmen) return false; e.aufnahmen = [{ n: 1, kurz: { v: 1 }, replay: letzte.fx.games.length ? 'Kick Off/A.replay' : null }]; return true; },
  };
  const a = aufbau(t, { extra: { rcon, aufnahmen, zeigen: (...x) => { gezeigt.push(x); return antwort; }, takt: (f, ms) => { uhren.push([f, ms]); return { unref() {} }; }, ...dazu } });
  return { ...a, fensterDaten: () => a.gesendet, rcon, gesendet, uhren, gezeigt, gesammelt, antworte: (x) => { antwort = x; } };
}
test('a training match gets a key of its own, the plugin is armed with it, and its recording lands in the match', async (t) => {
  const a = mitAufnahmen(t);
  const r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 3 }, 2000050), fx = r.state.fixtures[0], key = Date.parse('2026-12-21T18:00:00Z').toString(36);
  assert.equal(await a.rcon.send(['rlcareer_arm 2000050'], 5), 'ok');
  assert.deepEqual(a.gesendet[0], ['rlcareer_arm 2000050', `lauf 2000050 ${key} 0`]);
  assert.equal(a.uhren[0][1], 10000);
  const res = { teamGoals: 3, oppGoals: 1, players: [{ me: true, team: 0, goals: 3, shots: 5, saves: 1, assists: 0, score: 500 }, { bot: true, team: 1, goals: 1, shots: 4, saves: 2, assists: 0 }] };
  a.engine.applyUserResult(r.state, fx, res);
  await a.rcon.send(['rlcareer_arm 2000050']);
  assert.equal(a.gesendet[1][1], `lauf 2000050 ${key} 1`, 'the second game');
  assert.equal(a.uhren.length, 1, 'one clock');
  a.uhren[0][0]();
  assert.deepEqual(a.gesammelt.at(-1), [key, null], 'the running match is left alone');
  a.engine.applyUserResult(r.state, fx, res);
  const vorher = a.gesendet.length;
  a.uhren[0][0]();
  assert.deepEqual(a.gesammelt.at(-1), [null, key]);
  const e = a.stand().spiele[0];
  assert.equal(e.key, key);
  assert.deepEqual(e.linien.ich, { tore: 6, schuesse: 10, paraden: 2, vorlagen: 0, fuer: 6, gegen: 2 });
  assert.equal(e.aufnahmen[0].replay, 'Kick Off/A.replay', 'saved');
  assert.equal(vorher, a.gesendet.length);
});

test('watch in game: the window names match, game and moment, the answer comes back as a message once', (t) => {
  const a = mitAufnahmen(t), r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 1 }, 2000051), fx = r.state.fixtures[0];
  a.rcon.send(['rlcareer_arm 2000051']);
  a.engine.applyUserResult(r.state, fx, { teamGoals: 1, oppGoals: 0, players: [] });
  a.uhren[0][0]();
  const { key } = a.stand().spiele[0], sag = (x) => a.kanal.empfangen(`rlhu-training:${JSON.stringify(x)}`);
  assert.equal(sag({ art: 'zeigen', key, n: 1, t: 31.5 }), true);
  assert.deepEqual(a.gezeigt, [['Kick Off/A.replay', { kurz: { v: 1 } }, 31.5]]);
  assert.equal('meldung' in a.stand(), false, 'never stored');
  assert.equal(sag({ art: 'zeigen', key, n: 2, t: 0 }), false);
  assert.equal(sag({ art: 'zeigen', key: 'x', n: 1, t: 0 }), false);
  a.antworte({ ok: false, error: 'BakkesMod was not found.' });
  sag({ art: 'zeigen', key, n: 1, t: 0 });
  assert.deepEqual(a.fensterDaten().map((x) => x.meldung).filter(Boolean), [{ text: 'The replay opens in Rocket League.' }, { text: 'BakkesMod was not found.', fehler: true }]);
});

test('an abandoned training match keeps its key, so its recording can go', (t) => {
  const a = mitAufnahmen(t);
  a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 1 }, 2000052);
  a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 1 }, 2000053);
  assert.equal(a.stand().spiele[0].key, Date.parse('2026-12-21T18:00:00Z').toString(36));
});

test('an error while collecting or arming never stops the hub', async (t) => {
  const rcon = { send: async (b) => b }, wirf = () => { throw new Error('nein'); };
  const uhren = [], a = aufbau(t, { extra: { rcon, aufnahmen: { befehle: wirf, einsammeln: wirf }, takt: (f) => { uhren.push(f); return null; } } });
  a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 1 }, 2000054);
  assert.deepEqual(await rcon.send(['rlcareer_arm 2000054']), ['rlcareer_arm 2000054']);
  assert.equal(a.kanal.empfangen('rlhu-training:{"art":"laden"}'), true);
  assert.match(a.logs.join(), /recordings: nein/);
});

test('after a pause longer than the clock, the end of the match looks for its recording again', (t) => {
  let zeit = Date.parse('2026-12-21T18:00:00Z');
  const a = mitAufnahmen(t, { jetzt: () => new Date(zeit) }), r = a.kickoff.createMatch(welt(), { rlhuTraining: { format: '1v1' }, bestOf: 1 }, 2000055);
  a.rcon.send(['rlcareer_arm 2000055']);
  zeit += 31 * 60 * 1000;
  a.uhren[0][0]();
  a.engine.applyUserResult(r.state, r.state.fixtures[0], { teamGoals: 1, oppGoals: 0, players: [] });
  assert.equal(a.uhren.length, 2, 'a new clock');
  a.uhren[1][0]();
  assert.equal(a.stand().spiele[0].aufnahmen.length, 1);
});
