'use strict';
// The staff and the video channel day by day, through the real ultimate.js and a small stand-in for the hub. Today is 2028-02-23, a Wednesday.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const { LEUTE } = require('../addon/leute.js');
const K = require('../addon/kanal.js')(R, LEUTE);
const { start, ohnePartner, spieler } = require('./umgebung.js');
const { ICH, MEIN } = require('./laufend.js');

// Opened, without partners and with enough money, so that a test only sees what it sets up itself.
function bereit(aenderung, geld = 100000) {
  const x = start((s, u) => { s.wallet.balance = geld; if (aenderung) aenderung(s, u); });
  assert.deepEqual(x.tu({ art: 'start' }), { ok: true });
  ohnePartner(x);
  const { team, kanal } = x.s.rlhu;
  const bis = (tag) => {
    const halte = [];
    for (let i = 0; i < 400 && x.s.currentDate < tag; i++) {
      const r = x.weiter();
      if (r.stopped === 'matchday') x.s.fixtures = x.s.fixtures.filter((f) => f.id !== r.fixtureId);
      else if (r.stopped === 'rlhu') halte.push(x.s.currentDate);
    }
    assert.ok(x.s.currentDate >= tag);
    return halte;
  };
  // Hired without paying for it, so that only what comes afterwards counts.
  const leute = (stufe, ...rollen) => { for (const r of rollen.length ? rollen : K.ROLLEN) team.leute[r] = stufe; kanal.erster = false; };
  const nimm = (rolle, stufe) => x.tu({ art: 'k-nimm', rolle, stufe });
  return { ...x, team, kanal, bis, leute, nimm, ich: spieler(x.s, ICH), geld: () => x.s.wallet.balance, post: () => x.s.inbox.map((m) => m.title) };
}
const NICHT = /geht nicht mehr/;

// ---- Hiring ----
test('hiring costs the rest of the month, the 1st costs the whole wage', () => {
  const x = bereit();
  assert.deepEqual(x.nimm('social', 1), { ok: true });
  assert.equal(x.geld(), 98750, 'half a month at least');
  assert.equal(x.team.leute.social, 1);
  assert.equal(x.kanal.letztes.werte.m, 1250);
  x.bis('2028-03-01');
  assert.equal(x.geld(), 96250);
  assert.deepEqual(x.nimm('thumb', 1), { ok: true });
  assert.equal(x.geld(), 95050);
  x.bis('2028-03-31');
  assert.equal(x.geld(), 95050, 'not a second time in the same month');
});

test('without enough money nobody is hired and nothing changes', () => {
  const x = bereit(null, 900), vorher = structuredClone(x.s);
  const a = x.nimm('cutter', 1);
  assert.equal(a.ok, false);
  assert.match(a.error, /Geld/);
  assert.deepEqual(x.s, vorher);
});

test('changing to another person pays only the new one', () => {
  const x = bereit();
  x.nimm('thumb', 0);
  const geld = x.geld();
  assert.deepEqual(x.nimm('thumb', 2), { ok: true });
  assert.equal(geld - x.geld(), 1250);
  assert.equal(x.team.leute.thumb, 2);
  x.bis('2028-03-01');
  assert.equal(x.geld(), geld - 1250 - 2500);
});

test('what is not possible is refused', () => {
  const x = bereit((s) => { spieler(s, ICH).followers = 30000; });
  x.nimm('cutter', 0);
  for (const a of [{ art: 'k-nimm', rolle: 'koch', stufe: 0 }, { art: 'k-nimm', rolle: 'cutter', stufe: 0 }, { art: 'k-nimm', rolle: 'cutter', stufe: 2 }, { art: 'k-nimm', rolle: 'cutter', stufe: 3 }, { art: 'k-nimm', rolle: '__proto__', stufe: 0 }, { art: 'k-weg', rolle: 'thumb' }, { art: 'k-ton', ton: 'laut' }]) {
    const b = x.tu(a);
    assert.equal(b.ok, false, JSON.stringify(a));
    assert.match(b.error, NICHT);
  }
  assert.deepEqual(x.tu({ art: 'k-ton', ton: 'frech' }), { ok: true });
  assert.equal(x.team.ton, 'frech');
});

// ---- Payday ----
test('the wages are paid on the 1st, once, also after loading the save again', () => {
  const x = bereit();
  x.leute(1);
  x.bis('2028-03-01');
  assert.equal(x.geld(), 100000 - 8200);
  assert.deepEqual([x.kanal.letztes.werte.m, x.kanal.letztes.werte.date], [8200, '2028-03-01']);
  x.engine.nextUserSeries(x.s);
  const geladen = structuredClone(x.s);
  x.engine.nextUserSeries(geladen);
  assert.deepEqual([x.geld(), geladen.wallet.balance], [91800, 91800]);
  x.weiter();
  assert.equal(x.geld(), 91800);
});

test('the wages come after the income of the hub', () => {
  const x = bereit((s, u) => {
    const { advance } = u.engine;
    u.engine.advance = (st, ...r) => { const vor = st.currentDate, a = advance(st, ...r); if (st.currentDate.endsWith('-01') && st.currentDate !== vor) st.wallet.balance += 38100; return a; };
  }, 5000);
  x.leute(1);
  x.bis('2028-03-01');
  assert.deepEqual([x.team.pause, x.geld()], [false, 5000 + 38100 - 8200]);
});

test('too little money: a break, one message, the balance stays', () => {
  const x = bereit(null, 5000);
  x.leute(1);
  assert.deepEqual(x.bis('2028-03-01'), ['2028-03-01'], 'the player should have a look');
  assert.deepEqual([x.team.pause, x.geld()], [true, 5000]);
  assert.deepEqual(x.bis('2028-04-10'), []);
  assert.deepEqual([x.team.pause, x.geld(), x.post().filter((t) => /Pause/.test(t)).length], [true, 5000, 1], 'also not on the next payday');
});

test('the balance never goes below zero', () => {
  for (const geld of [0, 8199, 8200]) {
    const x = bereit(null, geld);
    x.leute(1);
    x.bis('2028-05-02');
    assert.ok(x.geld() >= 0, `${geld}: ${x.geld()}`);
    assert.equal(x.team.pause, true);
  }
  const ohne = bereit((s) => { delete s.wallet; });
  ohne.leute(1);
  ohne.bis('2028-03-02');
  assert.equal(ohne.team.pause, true);
});

test('the break ends on the first day with enough money, and that day is paid once', () => {
  const x = bereit(null, 5000);
  x.leute(1);
  x.bis('2028-03-05');
  x.s.wallet.balance = 8200;
  x.weiter();
  assert.deepEqual([x.team.pause, x.geld()], [false, 0]);
  x.s.wallet.balance = 20000;
  x.bis('2028-03-31');
  assert.equal(x.geld(), 20000);
  x.bis('2028-04-01');
  assert.equal(x.geld(), 11800);
});

test('somebody hired stays when the followers drop below the limit', () => {
  const x = bereit();
  x.leute(2);
  x.ich.followers = 1000;
  x.bis('2028-03-01');
  assert.deepEqual(x.team.leute, { cutter: 2, thumb: 2, social: 2, analyst: 2 });
  assert.equal(x.geld(), 100000 - 17000);
});

test('nobody can be hired during a break, and letting go can end it', () => {
  const x = bereit(null, 5000);
  x.leute(1);
  x.bis('2028-03-02');
  assert.match(x.nimm('cutter', 0).error, NICHT);
  assert.deepEqual(x.tu({ art: 'k-weg', rolle: 'social' }), { ok: true });
  assert.deepEqual([x.team.pause, x.geld()], [true, 5000], '5,700 are still too much');
  x.tu({ art: 'k-weg', rolle: 'analyst' });
  assert.deepEqual([x.team.pause, x.geld(), x.team.leute.analyst], [false, 1800, null]);
  const leer = bereit(null, 0);
  leer.leute(1, 'cutter');
  leer.bis('2028-03-02');
  leer.tu({ art: 'k-weg', rolle: 'cutter' });
  assert.deepEqual([leer.team.pause, leer.geld()], [false, 0], 'with nobody left it is over for free');
});

test('the payday of a skipped month comes after the income of the hub, and once', () => {
  const x = bereit((s, u) => {
    // The hub books what happened in the jump one day later.
    const { advance } = u.engine;
    let dran = false;
    u.engine.advance = (st, ...r) => { const a = advance(st, ...r); if (!dran && st.currentDate > '2028-10-01') { dran = true; st.wallet.balance += 38100; } return a; };
  }, 1000);
  x.s.currentDate = x.s.rlhu.heute = x.team.heute = '2028-09-18';
  x.team.monat = '2028-09';
  x.leute(1);
  x.engine.startNextSeason(x.s, x.rand);
  assert.deepEqual([x.s.currentDate, x.geld(), x.team.pause], ['2028-10-01', 1000, false]);
  x.s.currentDate = '2028-10-01';
  x.engine.nextUserSeries(x.s);
  assert.equal(x.geld(), 1000, 'the day of the jump itself is over');
  x.rufe.springen = 1;
  x.s.wallet.balance += 38100;
  x.engine.nextUserSeries(x.s);
  assert.deepEqual([x.s.currentDate, x.geld(), x.team.pause], ['2028-10-02', 1000 + 38100 - 8200, false]);
  x.engine.nextUserSeries(x.s);
  assert.equal(x.geld(), 1000 + 38100 - 8200);
});

test('after more than 31 missing days nothing is paid for that time, a shorter gap is caught up', () => {
  for (const [tage, gezahlt] of [[31, 8200], [32, 0], [200, 0]]) {
    const x = bereit();
    x.leute(1);
    x.s.fixtures = [];
    x.s.currentDate = R.plusTage(x.s.currentDate, tage);
    x.engine.nextUserSeries(x.s);
    assert.equal(x.geld(), 100000 - gezahlt, String(tage));
    const monat = x.team.monat;
    assert.equal(monat, x.s.currentDate.slice(0, 7));
  }
});

// ---- Material ----
let nr = 9000;
const spiel = ([goals, assists = 0, saves = 0, mehr = {}], ids = [20, 21, 22]) => ({ homeGoals: goals + 1, awayGoals: 1, homeLines: [{ id: ICH, goals, assists, saves, shots: goals + 2 }, { id: 5, goals: 1 }], awayLines: ids.map((id) => ({ id, goals: 0 })), ...mehr });
// A tournament that is over: one entry per series, in it one per game. mode: a duel
function turnier(x, serien, { id = nr++, name = 'Open 9', mode, gegner = 13, ids, stage = 'group', tag = x.s.currentDate, mehr = {} } = {}) {
  const e = { id, kind: 'open', name, startDate: tag, endDate: tag, stage: 'done', groups: [], standings: [], ...(mode && { mode }), ...mehr };
  (mode ? x.s.duels.events : x.s.events).push(e);
  for (const spiele of serien) {
    x.s.fixtures.push({ id: nr++, date: tag, stage, homeId: mode ? 95000 : MEIN, awayId: mode ? 95001 : gegner, bestOf: 5, played: true, userPlayed: true, homeWins: 1, awayWins: 0, ...(mode ? { duelId: id, mode } : { eventId: id }), games: spiele.map((g) => spiel(g, ids)) });
  }
  return e;
}
const stapel = (x) => x.kanal.stapel.map((e) => [e.stoff.name, e.st]);
// Plays a showmatch today, without waiting for an answer.
function showmatch(x, ids = [30], simuliert) {
  const s = x.s, e = { id: s.rlhu.naechste++, art: 'show', st: 'accepted', tag: s.currentDate, bo: 5, gegner: ids, partner: ids.length === 2 ? 5 : null, aktionen: {}, meinClub: MEIN, chance: 100 }, sein = spieler(s, ids[0]).teamId;
  s.rlhu.plan.push(e);
  const fx = { id: nr++, rlhu: e.id, kickoff: true, date: e.tag, bestOf: 5, stage: 'showmatch', homeId: MEIN, awayId: sein, teamSize: ids.length, lineups: { [MEIN]: [ICH, ...(e.partner ? [5] : [])], [sein]: ids }, played: false, homeWins: 0, awayWins: 0, games: [] };
  s.fixtures.push(fx);
  if (simuliert) x.engine.simulateFixture(s, fx, x.rand); else while (!fx.played) x.engine.applyUserResult(s, fx, { wir: true }, x.rand);
  return e;
}

test('the best game of a tournament becomes the video', () => {
  const x = bereit();
  x.leute(1);
  turnier(x, [[[2], [3]], [[1], [5, 1, 1], [4]], [[4]]]);
  x.weiter();
  const [e] = x.kanal.stapel;
  assert.deepEqual(e.stoff, { art: 'rlcs', name: 'Open 9', runde: 'group', gegner: 'Dachse', clubId: 13, mein: MEIN, wir: 6, sie: 1, t: 5, v: 1, p: 1, s: 7, modus: 3, punkte: 85, tag: '2028-02-23' });
  assert.equal(e.st, 'schnitt');
});

test('a tournament without a game of the player is skipped for good', () => {
  const x = bereit();
  x.leute(1);
  const e = turnier(x, [[[3]]]);
  x.s.fixtures.at(-1).games[0].homeLines[0].id = 8;
  x.weiter();
  assert.deepEqual([x.kanal.stapel, x.kanal.benutzt.includes(`e${e.id}`)], [[], true]);
  x.s.fixtures.at(-1).games[0].homeLines[0].id = ICH;
  x.weiter();
  assert.deepEqual(x.kanal.stapel, []);
});

test('simulated matches count the same', () => {
  const x = bereit();
  x.leute(1);
  turnier(x, [[[4]]]);
  x.s.fixtures.at(-1).userPlayed = false;
  x.weiter();
  assert.equal(x.kanal.stapel[0].stoff.t, 4);
  const y = bereit();
  y.leute(1);
  showmatch(y, [30], true);
  assert.equal(y.kanal.stapel.length, 1);
});

test('the 1v1 and 2v2 tournaments and a showmatch become videos, a scrim and the World Cup do not', () => {
  const x = bereit();
  x.leute(1);
  turnier(x, [[[8]]], { mode: 1, name: 'RLCS 1v1 Open', ids: [30] });
  turnier(x, [[[5]]], { mode: 2, name: 'RLCS 2v2 Open', ids: [30, 31], stage: 'final' });
  x.s.intl.cups.push({ id: 7, name: 'World Cup', stage: 'done', startDate: '2028-02-20', endDate: '2028-02-23' });
  x.s.fixtures.push({ id: nr++, wcId: 7, date: '2028-02-23', stage: 'final', homeId: 1, awayId: 2, played: true, games: [spiel([9])] });
  x.s.fixtures.push({ id: nr++, kickoff: true, date: '2028-02-23', stage: 'scrim', homeId: MEIN, awayId: 13, played: true, games: [spiel([9])] });
  showmatch(x, [30, 31]);
  x.weiter();
  assert.deepEqual(x.kanal.stapel.map(({ stoff }) => [stoff.art, stoff.name, stoff.gegner, stoff.clubId, stoff.modus, stoff.runde]), [
    ['show', 'Feer Showmatch', 'A1 & A2', 10, 2, 5], ['duell', 'RLCS 1v1 Open', 'A1', 10, 1, 'group'], ['duell', 'RLCS 2v2 Open', 'A1 & A2', 10, 2, 'final'],
  ]);
});

test('every tournament is used once', () => {
  const x = bereit();
  x.leute(1);
  turnier(x, [[[3]]]);
  x.bis('2028-03-03');
  assert.deepEqual([x.kanal.summe.videos + x.kanal.stapel.length, x.kanal.benutzt.length], [1, 3], 'and the two from before are marked as used');
});

test('the tournament that ends on the last day of the season still becomes a video', () => {
  const x = bereit();
  x.leute(1);
  x.s.currentDate = x.s.rlhu.heute = x.team.heute = '2028-09-18';
  x.team.monat = '2028-09';
  turnier(x, [[[5, 1, 1]]], { name: 'World Championship' });
  x.engine.startNextSeason(x.s, x.rand);
  assert.deepEqual(stapel(x), [['World Championship', 'schnitt']]);
  assert.equal(x.kanal.stapel[0].fertig, '2028-10-03', 'two days of editing, the jump itself does not count');
  x.s.events = []; x.s.duels.events = [];
  x.s.currentDate = '2028-10-03';
  x.engine.nextUserSeries(x.s);
  assert.deepEqual(stapel(x), [['World Championship', 'wahl']]);
});

test('without an editor or on a break nothing is collected', () => {
  for (const pause of [false, true]) {
    const x = bereit(null, pause ? 100 : 100000);
    x.leute(1, ...(pause ? K.ROLLEN : ['thumb']));
    x.team.pause = pause;
    turnier(x, [[[3]]]);
    showmatch(x);
    x.weiter();
    assert.deepEqual(x.kanal.stapel, []);
    Object.assign(x.team, { pause: false });
    x.s.wallet.balance = 100000;
    x.leute(1);
    x.weiter();
    assert.deepEqual(x.kanal.stapel, [], 'hiring later does not bring it back');
  }
});

test('one showmatch video in 30 days, tournaments are not limited', () => {
  const x = bereit();
  x.leute(1);
  x.s.duels.events = []; x.s.events = [];
  const n = () => x.kanal.summe.videos + x.kanal.stapel.length;
  showmatch(x, [30]);
  assert.deepEqual([n(), x.kanal.showBis], [1, '2028-03-24']);
  x.bis('2028-03-23');
  showmatch(x, [31]);
  assert.equal(n(), 1);
  x.weiter();
  showmatch(x, [32]);
  assert.equal(n(), 2);
  turnier(x, [[[2]]]);
  turnier(x, [[[3]]]);
  x.weiter();
  assert.equal(n(), 4);
});

test('the first editor takes the last tournament of the past 30 days, and only that one', () => {
  const x = bereit();
  assert.ok(x.kanal.benutzt.includes('e203'), 'the major of yesterday is already used');
  assert.deepEqual(x.nimm('cutter', 1), { ok: true });
  assert.deepEqual(x.kanal.stapel.map((e) => [e.stoff.name, e.stoff.gegner, e.st, e.fertig]), [['Lyon Major', 'Adler', 'schnitt', '2028-02-25']]);
  assert.match(x.kanal.letztes.text, /starts right away/);
  x.tu({ art: 'k-weg', rolle: 'cutter' });
  x.nimm('cutter', 2);
  assert.deepEqual(x.kanal.stapel, [], 'the second editor does not');
});

test('the first editor also finds a tournament in the season before, if the hub has already cleared its matches', () => {
  const archiv = (s, ende) => { s.seasonHistory[0].events = [{ id: 150, kind: 'worlds', name: 'World Championship', stage: 'done', startDate: ende, endDate: ende }, { id: 250, mode: 1, name: 'RLCS 1v1 Open', stage: 'done', startDate: '2027-06-14', endDate: '2027-06-14' }]; s.seasonHistory[0].fixtures[0].eventId = 150; s.seasonHistory[0].teams = [{ id: 10, name: 'Alt-Adler' }]; s.events = []; s.duels.events = []; };
  const x = bereit((s) => archiv(s, '2028-01-24'));
  x.nimm('cutter', 1);
  assert.deepEqual(x.kanal.stapel.map((e) => [e.stoff.name, e.stoff.gegner]), [['World Championship', 'Alt-Adler']], 'with the name of that time');
  const y = bereit((s) => archiv(s, '2028-01-23'));
  y.nimm('cutter', 1);
  assert.deepEqual([y.kanal.stapel, y.kanal.erster], [[], false], '31 days are too long');
});

test('a tournament that ends on the day of hiring does not become two videos', () => {
  const x = bereit();
  turnier(x, [[[5]]]);
  x.nimm('cutter', 0);
  assert.deepEqual(stapel(x), [['Open 9', 'schnitt']]);
  x.weiter();
  assert.deepEqual(stapel(x), [['Open 9', 'schnitt']]);
});

// ---- Editing ----
test('the editor needs three, two or one day', () => {
  for (const [stufe, tag] of [[0, '2028-02-26'], [1, '2028-02-25'], [2, '2028-02-24']]) {
    const x = bereit();
    x.leute(stufe);
    turnier(x, [[[3]]]);
    x.bis(R.plusTage(tag, -1));
    assert.deepEqual(x.kanal.stapel.map((e) => e.st), x.s.currentDate === '2028-02-23' ? [] : ['schnitt']);
    x.weiter();
    assert.deepEqual(x.kanal.stapel.map((e) => [e.st, e.bis]), [['wahl', R.plusTage(tag, 3)]]);
  }
});

test('the editor works on one video at a time, three tournaments within two days become three videos', () => {
  const x = bereit();
  x.leute(2, 'cutter');
  turnier(x, [[[3]]], { name: 'A' });
  turnier(x, [[[2]]], { name: 'B', mode: 1 });
  x.weiter();
  assert.deepEqual([x.kanal.videos.map((v) => v.stoff.name), stapel(x)], [['A'], [['B', 'schnitt']]]);
  turnier(x, [[[4]]], { name: 'C' });
  x.weiter();
  assert.deepEqual([x.kanal.videos.map((v) => v.stoff.name), stapel(x)], [['B', 'A'], [['C', 'schnitt']]]);
  x.weiter();
  assert.deepEqual(x.kanal.videos.map((v) => [v.stoff.name, v.hoch]), [['C', '2028-02-26'], ['B', '2028-02-25'], ['A', '2028-02-24']]);
});

test('a fourth waiting video drops the weakest', () => {
  const x = bereit();
  x.leute(0);
  for (const [name, tore] of [['A', 1], ['B', 4], ['C', 2], ['D', 5], ['E', 3]]) turnier(x, [[[tore]]], { name });
  x.weiter();
  assert.deepEqual(stapel(x), [['A', 'schnitt'], ['B', 'wartet'], ['D', 'wartet'], ['E', 'wartet']]);
});

test('with a designer there are three days to choose, then the honest picture is taken', () => {
  const x = bereit();
  x.leute(2);
  turnier(x, [[[5]]]);
  x.weiter();
  assert.equal(x.kanal.stapel[0].bis, '2028-02-27');
  x.bis('2028-02-27');
  assert.deepEqual(x.kanal.videos, []);
  x.weiter();
  assert.deepEqual(x.kanal.videos.map((v) => [v.art, v.hoch]), [['ehrlich', '2028-02-28']]);
  assert.deepEqual(x.kanal.stapel, []);
});

test('the editor goes on while a picture is being chosen, and two open choices both keep their three days', () => {
  const x = bereit();
  x.leute(2);
  turnier(x, [[[5]]], { name: 'A' });
  turnier(x, [[[4]]], { name: 'B' });
  x.weiter(); x.weiter();
  assert.deepEqual(x.kanal.stapel.map((e) => [e.stoff.name, e.st, e.bis]), [['A', 'wahl', '2028-02-27'], ['B', 'wahl', '2028-02-28']]);
  assert.deepEqual(x.tu({ art: 'k-hoch', id: x.kanal.stapel[1].id, bild: 'reiss' }), { ok: true });
  assert.deepEqual([x.kanal.videos.map((v) => v.stoff.name), stapel(x)], [['B'], [['A', 'wahl']]]);
});

test('the jump to the preseason does not use up the days for choosing or editing', () => {
  const x = bereit();
  x.leute(1);
  x.s.currentDate = x.s.rlhu.heute = x.team.heute = '2028-09-17';
  x.team.monat = '2028-09';
  turnier(x, [[[5]]], { name: 'A', tag: '2028-09-16' });
  turnier(x, [[[4]]], { name: 'B', tag: '2028-09-16' });
  x.s.events = x.s.events.filter((e) => e.stage === 'done');
  x.engine.nextUserSeries(x.s);
  x.rufe.springen = 1;
  x.engine.nextUserSeries(x.s);
  assert.deepEqual([x.s.currentDate, ...stapel(x)], ['2028-09-18', ['A', 'schnitt'], ['B', 'wartet']]);
  x.kanal.stapel[0].fertig = '2028-09-19';
  x.engine.startNextSeason(x.s, x.rand);
  assert.deepEqual(x.kanal.stapel.map((e) => [e.st, e.fertig]), [['schnitt', '2028-10-02'], ['wartet', null]]);
  x.engine.nextUserSeries(x.s);
  assert.deepEqual(x.kanal.stapel.map((e) => [e.st, e.fertig, e.bis]), [['wahl', '2028-10-02', '2028-10-05'], ['schnitt', '2028-10-04', null]]);
});

test('a break does not use them up either', () => {
  const x = bereit(null, 100);
  x.leute(1);
  x.bis('2028-02-28');
  turnier(x, [[[5]]], { name: 'A' });
  turnier(x, [[[4]]], { name: 'B' });
  x.bis('2028-03-06');
  assert.deepEqual([x.team.pause, x.kanal.stapel.map((e) => [e.st, e.fertig])], [true, [['schnitt', '2028-03-07'], ['wartet', null]]], 'one of two days was over');
  assert.equal(x.tu({ art: 'k-hoch', id: x.kanal.stapel[0].id, bild: 'ehrlich' }).ok, false);
});

test('without a designer it goes online right away with the honest picture', () => {
  const x = bereit();
  x.leute(2, 'cutter');
  turnier(x, [[[5]]]);
  x.weiter();
  assert.deepEqual([x.kanal.stapel, x.kanal.videos.map((v) => [v.art, v.hoch, v.tage])], [[], [['ehrlich', '2028-02-24', 1]]]);
  const y = bereit();
  y.leute(2);
  turnier(y, [[[5]]]);
  y.weiter();
  y.tu({ art: 'k-weg', rolle: 'thumb' });
  y.weiter();
  assert.deepEqual(y.kanal.videos.map((v) => v.art), ['ehrlich'], 'also if the designer leaves before the choice');
});

test('the picture with the rival is only there with a rival, and brings 1.25 points once', () => {
  const x = bereit();
  x.leute(2);
  turnier(x, [[[5]]]);
  x.weiter();
  const rl = x.s.rlhu, id = x.kanal.stapel[0].id;
  for (const bild of ['schoen', undefined, 'toString']) assert.equal(x.tu({ art: 'k-hoch', id, bild }).ok, false);
  const rivalen = rl.rivalenListe;
  rl.rivalenListe = [];
  assert.equal(x.tu({ art: 'k-hoch', id, bild: 'rival' }).ok, false);
  rl.rivalenListe = rivalen;
  const vorher = rl.extra[rivalen[0]] || 0;
  assert.deepEqual(x.tu({ art: 'k-hoch', id, bild: 'rival' }), { ok: true });
  assert.equal(rl.extra[rivalen[0]] - vorher, 1.25);
  assert.equal(x.tu({ art: 'k-hoch', id, bild: 'rival' }).ok, false, 'only once');
  x.bis('2028-03-04');
  assert.equal(rl.extra[rivalen[0]] - vorher, 1.25);
});

test('an old title keeps its rival', () => {
  const x = bereit();
  x.leute(2);
  turnier(x, [[[5]]]);
  x.weiter();
  const rl = x.s.rlhu, alt = spieler(x.s, rl.rivalenListe[0]);
  x.tu({ art: 'k-hoch', id: x.kanal.stapel[0].id, bild: 'rival' });
  const [v] = x.kanal.videos, { name } = alt;
  rl.rivalenListe = [33];
  alt.name = 'Anders';
  assert.deepEqual(K.titel(v.stoff, v.art, v.rivale)[1], { name });
});

test('a finished video stops the advance once', () => {
  for (const leute of [K.ROLLEN, ['cutter']]) {
    const x = bereit();
    x.leute(1, ...leute);
    turnier(x, [[[5]]]);
    assert.deepEqual(x.bis('2028-02-29'), ['2028-02-25']);
    assert.equal(x.post().filter((t) => /Video/.test(t)).length, 1);
  }
});

test('letting the editor go drops what is not online yet', () => {
  const x = bereit();
  x.leute(2);
  turnier(x, [[[5]]], { name: 'A' });
  turnier(x, [[[4]]], { name: 'B' });
  x.weiter();
  x.tu({ art: 'k-hoch', id: x.kanal.stapel[0].id, bild: 'ehrlich' });
  x.tu({ art: 'k-weg', rolle: 'cutter' });
  assert.deepEqual([x.kanal.stapel, x.kanal.videos.length], [[], 1]);
  x.weiter();
  assert.deepEqual([x.kanal.stapel, x.kanal.videos[0].tage], [[], 2]);
});

// ---- Numbers ----
// Only the editor, so that nothing but the video changes followers and money.
function online(x, mehr) {
  x.leute(2, 'cutter');
  turnier(x, [[[5, 1, 1]]], mehr);
  x.weiter();
  return x.kanal.videos[0];
}
const stand = (x) => ({ auf: x.kanal.summe.auf, abo: x.kanal.abos, fol: x.ich.followers, geld: x.geld() });
const plus = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, b[k] - a[k]]));

test('the first day is booked when uploading, the seven days add up to the whole', () => {
  const x = bereit(), vorher = stand(x), v = online(x);
  assert.deepEqual(plus(vorher, stand(x)), K.bisher(v, 1));
  assert.ok(v.ganz.geld > 1000);
  x.weiter();
  assert.deepEqual(plus(vorher, stand(x)), K.bisher(v, 2));
  x.leute(null);
  x.bis('2028-03-01');
  assert.deepEqual(plus(vorher, stand(x)), v.ganz);
  assert.equal(x.kanal.einnahmen.monat, '2028-03');
  assert.equal(x.kanal.einnahmen.geld, v.ganz.geld - K.bisher(v, 6).geld, 'only what came in March');
  x.bis('2028-03-12');
  assert.deepEqual(plus(vorher, stand(x)), v.ganz);
});

test('several days in one catch-up book the same as one after another', () => {
  const einzeln = bereit(), auf = bereit();
  for (const x of [einzeln, auf]) { online(x, { id: 8000 }); x.leute(null); }
  einzeln.bis('2028-03-01');
  auf.s.currentDate = '2028-03-01';
  auf.engine.nextUserSeries(auf.s);
  assert.deepEqual(stand(auf), stand(einzeln));
  assert.deepEqual(auf.kanal, einzeln.kanal);
});

test('a running video goes on during a break and in the jump to the preseason', () => {
  const x = bereit(null, 0), v = online(x);
  x.team.leute.cutter = 2;
  x.s.wallet.balance = 0;
  x.team.pause = true;
  const geld = x.geld(), bis1 = K.bisher(v, 1).geld;
  x.weiter(); x.weiter();
  assert.equal(x.team.pause, true);
  assert.equal(x.geld() - geld, K.bisher(v, 3).geld - bis1);
  const y = bereit();
  y.s.currentDate = y.s.rlhu.heute = y.team.heute = '2028-09-17';
  y.team.monat = '2028-09';
  y.s.events = [{ id: 1, name: 'x', stage: 'pending', startDate: '2028-09-13', endDate: '2028-09-18' }];
  y.s.fixtures = [];
  const vorher = stand(y), w = online(y);
  y.engine.startNextSeason(y.s, y.rand);
  assert.deepEqual([w.tage, plus(vorher, stand(y))], [7, w.ganz]);
});

test('followers of a video count for the follower goal of a partner', () => {
  const x = bereit(), v = x.s.rlhu.partner.ich.plaetze[0] = { k: 'flinqo', v: 'zuschauer', seit: x.s.currentDate, ende: '2028-05-31', lohn: 1000, raten: 3, stufe: 1, ziel: { g: 'follower', n: 500 }, sicher: 0, start: x.ich.followers, r: 0, st: 'laeuft' };
  const w = online(x), { MARKEN } = require('../addon/marken.js'), P = require('../addon/partner.js')(R, MARKEN);
  assert.equal(P.stand(x.s, x.s.rlhu, 'ich', v), K.bisher(w, 1).fol);
});

test('after more than 31 missing days running videos are finished without booking, waiting ones are gone', () => {
  const x = bereit(), v = online(x);
  turnier(x, [[[4]]]);
  x.weiter();
  x.leute(1);
  turnier(x, [[[4]]]);
  x.weiter();
  assert.equal(x.kanal.stapel.length, 1);
  const vorher = stand(x);
  x.s.fixtures = [];
  turnier(x, [[[4]]], { tag: '2028-03-20' });
  x.s.currentDate = '2028-04-20';
  x.engine.nextUserSeries(x.s);
  assert.deepEqual([x.kanal.videos.every((w) => w.tage === 7), v.tage, x.kanal.stapel, x.geld(), x.kanal.abos], [true, 7, [], vorher.geld, vorher.abo]);
});

test('40 videos stay in the save, the counters go on', () => {
  const x = bereit();
  x.leute(2, 'cutter');
  x.s.events = []; x.s.duels.events = []; x.s.fixtures = [];
  for (let i = 0; i < 45; i++) { turnier(x, [[[2]]]); x.weiter(); x.s.wallet.balance = 100000; }
  assert.deepEqual([x.kanal.videos.length, x.kanal.summe.videos], [40, 45]);
  assert.ok(x.kanal.benutzt.length <= 60);
});
