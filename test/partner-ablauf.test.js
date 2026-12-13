'use strict';
// Partners day by day, through the real ultimate.js and a small stand-in for the hub. Today is 2028-02-23, a Wednesday.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const { MARKEN } = require('../addon/marken.js');
const { start, ohnePartner, spieler } = require('./umgebung.js');
const { ICH, MEIN } = require('./laufend.js');

// Opened, but without any offer, so that a test only sees what it sets up itself.
function bereit(aenderung) {
  const x = start((s, u) => { s.ledger = []; u.engine.pushLedger = (st, kind, amount, note) => st.ledger.push({ kind, amount, note }); if (aenderung) aenderung(s, u); });
  assert.deepEqual(x.tu({ art: 'start' }), { ok: true });
  ohnePartner(x);
  const pt = x.s.rlhu.partner;
  const bis = (tag) => {
    for (let i = 0; i < 400 && x.s.currentDate < tag; i++) {
      const r = x.weiter();
      if (r.stopped === 'matchday') x.s.fixtures = x.s.fixtures.filter((f) => f.id !== r.fixtureId);
    }
    assert.ok(x.s.currentDate >= tag);
  };
  const post = () => x.s.inbox.map((m) => m.title);
  // A running contract on a place. Goals are small and neutral unless the test says otherwise.
  const vertrag = (k, mehr = {}, platz = MARKEN[k].h ? 0 : 1) => (pt[MARKEN[k].s].plaetze[platz] = { k, v: MARKEN[k].v, seit: x.s.currentDate, ende: '2028-05-31', lohn: 1000, raten: 3, stufe: 1, ziel: { g: 'shows', n: 3 }, sicher: 0, start: 0, r: 0, st: 'laeuft', ...mehr });
  const angebot = (k, mehr = {}) => { const o = { k, v: MARKEN[k].v, tag: x.s.currentDate, bis: '2028-03-08', ende: '2028-05-31', lohn: 1500, sicher: 2, ziele: [{ g: 'shows', n: 2 }, { g: 'shows', n: 3 }, { g: 'shows', n: 4 }], ...mehr }; pt[MARKEN[k].s].angebote.push(o); return o; };
  return { ...x, pt, bis, post, vertrag, angebot, geld: () => x.s.wallet.balance, kasse: () => x.s.teams.find((c) => c.id === MEIN).budget || 0 };
}
// An RLCS series of the own club, like the hub stores it.
let nr = 900;
const serie = (s, mehr = {}, zeile = {}) => s.fixtures.push({
  id: nr++, eventId: 204, date: s.currentDate, stage: 'group', homeId: MEIN, awayId: 13, bestOf: 1, played: true, userPlayed: true, homeWins: 1, awayWins: 0,
  games: [{ homeLines: [{ id: ICH, goals: 2, assists: 1, saves: 3, ...zeile }, { id: 5, goals: 9 }], awayLines: [{ id: 20, goals: 0 }] }], ...mehr,
});

// ---- Money ----
test('the pay comes on the 1st of the month, to the player and into the budget of the club', () => {
  const x = bereit();
  x.vertrag('flinqo', { lohn: 4500 });
  x.vertrag('nappalo', { lohn: 1500 });
  x.vertrag('torvanta', { lohn: 2900 });
  const [geld, kasse] = [x.geld(), x.kasse()];
  x.bis('2028-02-29');
  assert.equal(x.geld(), geld);
  x.bis('2028-03-01');
  assert.deepEqual([x.geld() - geld, x.kasse() - kasse], [6000, 2900]);
  assert.deepEqual(x.s.ledger, [{ kind: 'sponsor', amount: 2900, note: 'Torvanta' }], 'the own money is not in the ledger of the club');
  assert.deepEqual([x.pt.ich.letztes.werte.m, x.pt.club.letztes.werte.m], [6000, 2900]);
  x.bis('2028-03-31');
  assert.equal(x.geld() - geld, 6000, 'once a month');
});

test('the same day twice pays once, also after loading the save again', () => {
  const x = bereit();
  x.vertrag('flinqo');
  x.bis('2028-03-01');
  const geld = x.geld();
  x.engine.nextUserSeries(x.s);
  const geladen = structuredClone(x.s);
  x.engine.nextUserSeries(geladen);
  assert.deepEqual([x.geld(), geladen.wallet.balance], [geld, geld]);
});

test('a contract until the end of May pays three times, also after an injury that moves the end', () => {
  for (const verletzt of [false, true]) {
    const x = bereit(), geld = x.geld();
    const v = x.vertrag('flinqo', { ziel: { g: 'shows', n: 99 } });
    if (verletzt) spieler(x.s, ICH).absence = { cat: 'injury', until: '2028-02-25' };
    x.bis('2028-07-01');
    assert.equal(x.geld() - geld, 3000, String(verletzt));
    assert.equal(v.ende, verletzt ? '2028-06-02' : '2028-05-31');
  }
});

test('a fault while booking does not pay anybody twice', () => {
  const x = bereit((s, u) => { u.engine.pushLedger = (st, kind, amount, note) => { if (note === 'Crustavio') throw new Error('ledger'); }; });
  x.vertrag('torvanta', { lohn: 2000 });
  x.vertrag('crustavio', { lohn: 100 }, 1);
  x.vertrag('burrowtown', { lohn: 300 }, 2);
  const kasse = x.kasse();
  x.bis('2028-03-04');
  assert.equal(x.kasse() - kasse, 2400);
  assert.match(x.logs.join(), /ledger/);
});

test('the bonus follows the level and is paid on the day after the end', () => {
  for (const [stufe, mal] of [[0, 1], [1, 2], [2, 4]]) {
    const x = bereit();
    x.vertrag('flinqo', { stufe, raten: 0, ende: '2028-02-25', ziel: { g: 'shows', n: 2 } });
    x.pt.zaehler.shows = 2;
    const geld = x.geld();
    x.bis('2028-02-25');
    assert.equal(x.geld(), geld);
    x.bis('2028-02-26');
    assert.equal(x.geld() - geld, 1000 * mal);
    assert.equal(x.pt.ich.plaetze[0].st, 'geschafft');
  }
});

test('the raffle brings 500 followers and 0.3 percent on the 1st, and they do not count for a follower goal', () => {
  const x = bereit();
  x.vertrag('crumbolt');
  const v = x.vertrag('flinqo', { ziel: { g: 'follower', n: 5000 }, start: 300000 });
  x.bis('2028-03-02');
  assert.equal(spieler(x.s, ICH).followers, 300000 + 500 + 900);
  assert.equal(v.start, 301400);
});

test('no raffle any more on the 1st after the contract has ended', () => {
  const x = bereit();
  x.vertrag('crumbolt', { ende: '2028-02-29', raten: 0 });
  x.bis('2028-03-02');
  assert.equal(spieler(x.s, ICH).followers, 300000);
});

// ---- Counting ----
test('goals, assists, saves and wins of the own lines are counted on the day after, each series once', () => {
  const x = bereit();
  serie(x.s);
  serie(x.s, { homeWins: 0, awayWins: 1 });
  serie(x.s, { homeId: 13, awayId: MEIN, homeWins: 0, awayWins: 1, games: [{ homeLines: [], awayLines: [{ id: 5, goals: 1 }] }] });
  const z = () => { const { siege, clubsiege, tore, vorlagen, paraden } = x.pt.zaehler; return [siege, clubsiege, tore, vorlagen, paraden]; };
  assert.deepEqual(z(), [0, 0, 0, 0, 0]);
  x.weiter();
  assert.deepEqual(z(), [1, 2, 4, 2, 6], 'without the player it only counts for the club');
  x.weiter();
  assert.deepEqual(z(), [1, 2, 4, 2, 6]);
});

test('duels, the World Cup, scrims and showmatches are not RLCS results', () => {
  const x = bereit();
  for (const mehr of [{ eventId: null, duelId: 301 }, { eventId: null, wcId: 1 }, { kickoff: true }, { eventId: null }]) serie(x.s, mehr);
  x.weiter();
  assert.deepEqual([x.pt.zaehler.siege, x.pt.zaehler.tore], [0, 0]);
});

test('every tournament gives its place and its form exactly once', () => {
  const x = bereit((s) => { Object.assign(s.seasonHistory[0].events[0], { id: 150, mode: undefined, kind: 'open', stage: 'done', startDate: '2027-02-01', endDate: '2027-02-02', standings: [{ teamId: MEIN, placement: 5 }] }); s.seasonHistory[0].fixtures[0].eventId = 150; });
  assert.deepEqual(x.pt.fertig.sort(), [202, 203], 'the ones before do not count');
  assert.deepEqual(x.pt.form.ich.map((f) => f.platz), [5, 2, 3], 'but they say how good the player is, the season before too');
  const open = x.s.events.find((e) => e.id === 204);
  x.bis('2028-03-27');
  serie(x.s);
  Object.assign(open, { stage: 'done', standings: [{ teamId: MEIN, placement: 1 }] });
  x.weiter(); x.weiter();
  assert.deepEqual(x.pt.turniere, [{ id: 204, von: '2028-03-25', platz: 1, clubId: MEIN, dabei: true }]);
  assert.deepEqual(x.pt.form.ich.at(-1), { siege: 1, tore: 2, vorlagen: 1, paraden: 3, platz: 1 });
  assert.deepEqual(x.pt.form.club.at(-1), { siege: 1, platz: 1 });
});

test('a final won on the day of signing does not count for the new contract, a series after it does', () => {
  const x = bereit(), open = x.s.events.find((e) => e.id === 204);
  x.s.fixtures = x.s.fixtures.filter((f) => f.played);
  x.bis('2028-03-27');
  serie(x.s);
  Object.assign(open, { stage: 'done', standings: [{ teamId: MEIN, placement: 1 }] });
  x.angebot('tidewick', { bis: '2028-04-09', ziele: Array(3).fill({ g: 'platz', n: 1, top: 1 }) });
  x.angebot('thumblewick', { bis: '2028-04-09', ziele: Array(3).fill({ g: 'tore', n: 10 }) });
  x.angebot('toastrich', { bis: '2028-04-09', ziele: Array(3).fill({ g: 'siege', n: 10 }) });
  for (const k of ['tidewick', 'thumblewick', 'toastrich']) assert.deepEqual(x.tu({ art: 'p-ja', k, stufe: 1 }), { ok: true });
  serie(x.s);
  x.weiter(); x.weiter();
  const P = require('../addon/partner.js')(R, MARKEN), stand = x.pt.ich.plaetze.map((v) => P.stand(x.s, x.s.rlhu, 'ich', v));
  assert.deepEqual(stand, [0, 2, 1]);
});

test('a scrim, a showmatch and a win against a rival are counted where they are booked', () => {
  const x = bereit(), z = x.pt.zaehler;
  x.s.rlhu.rivalenListe = [31];
  x.tu({ art: 'scrim', club: 13, tag: '2028-02-25', bo: 3, fokus: 'team' });
  x.tu({ art: 'show', ids: [31], partner: null, tag: '2028-03-02', bo: 5 });
  x.plan().forEach((e) => { e.chance = 100; });
  for (let i = 0; i < 12 && x.s.currentDate < '2028-03-03'; i++) {
    const r = x.weiter(), fx = r.stopped === 'matchday' && x.s.fixtures.find((f) => f.id === r.fixtureId);
    if (fx) x.engine.simulateFixture(x.s, fx, x.rand);
  }
  assert.deepEqual([z.scrims, z.shows, z.rivale], [1, 1, 1]);
  serie(x.s, {}, {});
  x.s.fixtures.at(-1).games[0].awayLines = [{ id: x.s.rlhu.rivalenListe[0] }];
  x.weiter();
  assert.equal(z.rivale, 2, 'an RLCS win against a rival as well');
});

// ---- The end of a contract ----
const amEnde = (x, k, mehr = {}) => { const v = x.vertrag(k, { raten: 0, ende: '2028-02-24', ...mehr }); x.bis('2028-02-25'); return v; };

test('a reached goal brings an extension with 15 percent more, three times at most', () => {
  for (const r of [0, 2, 3]) {
    const x = bereit();
    x.pt.zaehler.shows = 3;
    const v = amEnde(x, 'flinqo', { r, lohn: 4500 });
    assert.equal(v.st, 'geschafft');
    if (r === 3) {
      assert.equal(v.neu, null);
      assert.equal(x.pt.ich.pause.flinqo, '2028-04-25');
      continue;
    }
    assert.deepEqual([v.neu.lohn, v.neu.ende, v.bis], [5200, '2028-08-31', '2028-03-10']);
    assert.match(x.post().at(-1), /Flinqo/);
    assert.deepEqual(x.tu({ art: 'p-weiter', platz: 0, stufe: 2 }), { ok: true });
    const w = x.pt.ich.plaetze[0];
    assert.deepEqual([w.st, w.r, w.lohn, w.raten, w.stufe], ['laeuft', r + 1, 5200, 6, 2]);
  }
});

test('an extension nobody answers is gone after 14 days', () => {
  const x = bereit();
  x.pt.zaehler.shows = 3;
  amEnde(x, 'flinqo');
  x.bis('2028-03-10');
  assert.ok(x.pt.ich.plaetze[0]);
  x.bis('2028-03-11');
  assert.equal(x.pt.ich.plaetze[0], null);
  assert.equal(x.pt.ich.pause.flinqo, '2028-05-10');
  assert.equal(x.tu({ art: 'p-weiter', platz: 0, stufe: 1 }).ok, false);
});

test('a missed goal costs the bonus and 180 days, and the place takes a new partner at once', () => {
  const x = bereit(), geld = x.geld(), v = amEnde(x, 'flinqo');
  assert.deepEqual([v.st, v.neu, v.erreicht, x.geld()], ['verfehlt', null, 0, geld]);
  assert.equal(x.pt.ich.pause.flinqo, R.plusTage('2028-02-25', 180));
  x.angebot('zingaroo', { ende: '2028-08-31' });
  assert.deepEqual(x.tu({ art: 'p-ja', k: 'zingaroo', stufe: 0 }), { ok: true });
  assert.equal(x.pt.ich.plaetze[0].k, 'zingaroo');
});

test('a contract without a single tournament ends without a result and without a rest', () => {
  const x = bereit();
  x.s.events = [];
  const geld = x.geld(), v = amEnde(x, 'nappalo', { ziel: { g: 'siege', n: 5 }, sicher: 3 });
  assert.deepEqual([v.st, !!v.neu, x.geld()], ['ohne', true, geld]);
  assert.equal(x.pt.ich.pause.nappalo, '2099-01-01', 'unchanged');
});

test('declining, letting something pass and ending early', () => {
  const x = bereit(), pause = x.pt.ich.pause;
  x.pt.zaehler.shows = 3;
  amEnde(x, 'flinqo');
  x.tu({ art: 'p-ende', platz: 0 });
  assert.deepEqual([x.pt.ich.plaetze[0], pause.flinqo], [null, '2028-04-25'], 'extension declined');
  x.vertrag('zingaroo', { ende: '2028-08-31' });
  x.tu({ art: 'p-ende', platz: 0 });
  assert.deepEqual([x.pt.ich.plaetze[0], pause.zingaroo], [null, R.plusTage('2028-02-25', 180)], 'ended early');
  x.angebot('hushmoth');
  x.tu({ art: 'p-nein', k: 'hushmoth' });
  assert.deepEqual([x.pt.ich.angebote, pause.hushmoth], [[], '2028-04-25'], 'offer declined');
  x.angebot('gripmunk', { bis: '2028-03-01' });
  x.bis('2028-03-01');
  assert.equal(x.pt.ich.angebote.length, 1);
  x.bis('2028-03-02');
  assert.deepEqual([x.pt.ich.angebote, pause.gripmunk], [[], '2028-05-01'], 'offer passed');
});

test('the coach extends by himself and signs on Mondays, the recommendation first', () => {
  const x = bereit();
  x.pt.zaehler.scrims = 99;
  const v = amEnde(x, 'torvanta', { ziel: { g: 'scrims', n: 1 } });
  assert.equal(v.st, 'geschafft');
  x.angebot('rainbeaver', { lohn: 900 });
  x.angebot('mufflemole', { lohn: 1100 });
  assert.deepEqual(x.tu({ art: 'p-empf', k: 'rainbeaver' }), { ok: true });
  x.s.trust = 80;
  x.bis('2028-02-28');
  assert.deepEqual([x.pt.club.plaetze[0].r, x.pt.club.plaetze[0].st, x.pt.club.plaetze[0].stufe], [1, 'laeuft', 1]);
  assert.deepEqual([x.pt.club.plaetze[1].k, x.pt.club.plaetze[2], x.pt.club.empf], ['rainbeaver', null, null], 'one new partner a week');
  assert.ok(x.post().some((p) => p.includes('Rainbeaver')));
  x.bis('2028-03-06');
  assert.equal(x.pt.club.plaetze[2].k, 'mufflemole');
});

// ---- Offers ----
test('the first opening brings up to three offers per side with a main partner among them, always the same ones', () => {
  const marken = () => { const x = start(); x.tu({ art: 'start' }); const { ich, club } = x.s.rlhu.partner; return [ich, club].map((s) => s.angebote.map((o) => o.k)); };
  const [ich, club] = marken();
  assert.deepEqual([ich.length, club.length], [3, 3]);
  for (const liste of [ich, club]) {
    assert.ok(MARKEN[liste[0]].h);
    assert.equal(new Set(liste.map((k) => MARKEN[k].v)).size, 3, 'three different benefits');
  }
  assert.deepEqual(marken(), [ich, club]);
});

test('offers arrive on Mondays, the ones for the player stop the advance', () => {
  const x = start();
  x.tu({ art: 'start' });
  const pt = x.s.rlhu.partner, tage = { ich: [], club: [] };
  for (const s of ['ich', 'club']) pt[s].angebote = [];
  let halt = 0;
  for (let i = 0; i < 70; i++) {
    const vorher = { ich: pt.ich.angebote.length, club: pt.club.angebote.map((o) => o.k).join() };
    const r = x.weiter();
    if (pt.ich.angebote.length > vorher.ich) { tage.ich.push(x.s.currentDate); assert.equal(r.stopped, 'rlhu'); halt++; }
    if (pt.club.angebote.some((o) => o.tag === x.s.currentDate)) tage.club.push(x.s.currentDate);
    if (r.stopped === 'matchday') x.s.fixtures = x.s.fixtures.filter((f) => f.id !== r.fixtureId);
    assert.ok(pt.ich.angebote.length <= 3 && pt.club.angebote.length <= 3);
  }
  assert.ok(halt >= 2 && halt <= 6, String(halt));
  assert.ok(tage.club.length >= 1);
  for (const tag of [...tage.ich, ...tage.club]) assert.equal(R.montag(tag), tag);
});

test('the goals of an open offer follow the tournaments that are left, pay and end stay', () => {
  const x = bereit();
  x.s.events.find((e) => e.id === 205).field = [MEIN];
  const o = x.angebot('nappalo', { bis: '2028-04-20', sicher: 9 });
  x.weiter();
  assert.deepEqual([o.sicher, o.ziele.map((z) => z.g)], [2, ['siege', 'siege', 'siege']]);
  x.s.fixtures = x.s.fixtures.filter((f) => f.played);
  x.bis('2028-03-26');
  assert.deepEqual([o.sicher, o.ziele[0].g, o.lohn, o.ende], [1, 'follower', 1500, '2028-05-31']);
});

// ---- Special cases ----
test('the brand deals of the hub do not move the end of a contract', () => {
  const x = bereit(), v = x.vertrag('flinqo');
  spieler(x.s, ICH).absence = { media: true, until: '2028-02-26' };
  x.bis('2028-02-28');
  assert.equal(v.ende, '2028-05-31');
});

test('with a new club the club side starts empty, gets no money of the old one, and the own partners stay', () => {
  const x = bereit();
  x.vertrag('torvanta', { lohn: 5000 });
  x.vertrag('flinqo');
  x.bis('2028-02-29');
  const geld = x.geld();
  Object.assign(x.s, { userTeamId: 14 });
  spieler(x.s, ICH).teamId = 14;
  x.s.teams.find((c) => c.id === MEIN).playerIds = [5, 6, 8];
  x.s.teams.find((c) => c.id === 14).playerIds = [23, 24, 25, ICH];
  x.weiter();
  assert.equal(x.s.currentDate, '2028-03-01');
  assert.equal(x.s.teams.find((c) => c.id === 14).budget || 0, 0);
  assert.equal(x.geld() - geld, 1000);
  assert.deepEqual([x.pt.club.plaetze, x.pt.form.club, x.pt.ich.plaetze[0].k], [[null, null, null], [], 'flinqo']);
});

test('after more than 31 missing days everything moves by the gap and nothing is paid', () => {
  const x = bereit(), geld = x.geld(), v = x.vertrag('flinqo'), o = x.angebot('hushmoth');
  x.s.currentDate = '2028-06-23'; // 121 days later
  x.engine.nextUserSeries(x.s);
  assert.equal(x.geld(), geld);
  assert.deepEqual([v.ende, v.raten, v.st, o.bis], [R.plusTage('2028-05-31', 121), 3, 'laeuft', R.plusTage('2028-03-08', 121)]);
  x.bis('2028-07-01');
  assert.equal(x.geld() - geld, 1000);
});

test('the first click after more than 31 missing days already sees the new dates, they move only once', () => {
  const x = bereit(), v = x.vertrag('flinqo'), o = x.angebot('hushmoth');
  x.s.currentDate = '2028-06-23';
  assert.deepEqual(x.tu({ art: 'p-ja', k: 'hushmoth', stufe: 0 }), { ok: true });
  x.weiter(); x.weiter();
  assert.deepEqual([v.ende, x.pt.ich.plaetze[1].ende, o.ende], Array(3).fill(R.plusTage('2028-05-31', 121)));
});

test('actions with wrong values change nothing', () => {
  const x = bereit();
  x.angebot('hushmoth');
  x.angebot('rainbeaver');
  x.vertrag('nappalo', {}, 1);
  x.vertrag('gripmunk', {}, 2);
  const vorher = JSON.stringify(x.s);
  for (const a of [{ art: 'p-ja', k: 'hushmoth', stufe: 1 }, { art: 'p-ja', k: 'flinqo', stufe: 1 }, { art: 'p-ja', k: 'rainbeaver', stufe: 1 }, { art: 'p-ja', k: 'hushmoth', stufe: 3 }, { art: 'p-ja', k: '__proto__', stufe: 1 },
    { art: 'p-nein', k: 'flinqo' }, { art: 'p-weiter', platz: 1, stufe: 1 }, { art: 'p-weiter', platz: 9, stufe: 1 }, { art: 'p-ende', platz: 0 }, { art: 'p-ende' }, { art: 'p-empf', k: 'hushmoth' }]) {
    assert.deepEqual(x.tu(a), { ok: false, error: 'Das geht nicht mehr.' }, JSON.stringify(a));
  }
  assert.equal(JSON.stringify(x.s), vorher);
});
