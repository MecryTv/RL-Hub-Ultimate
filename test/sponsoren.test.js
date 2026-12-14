'use strict';
// Relationship with brands, the hub's jobs, tasks of the month, special offers: through the real ultimate.js, with a small stand-in for the hub.
// Today is 2028-02-23, a Wednesday. Tournaments: 1v1 Open 4 to 6 March, Open 4 25 to 27 March, Open 5 8 to 10 April.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const { MARKEN } = require('../addon/marken.js');
const S = require('../addon/sponsoren.js')(R, MARKEN);
const { start, ohnePartner, sicher, spieler, worte } = require('./umgebung.js');
const { ICH, MEIN } = require('./laufend.js');

const HEUTE = '2028-02-23';
let nr = 70;
const job = (mehr = {}) => ({ id: nr++, brandId: 'ikeo', brandName: 'IKEO', colour: '#0058A3', ink: '#FFDA1A', from: 'Marketing, IKEO', pid: ICH, playerName: 'Ich', kind: 'shoot', short: 'Catalogue shoot', mail: '', days: 2, weeks: 0, fee: 20000, posted: HEUTE, expires: '2028-03-05', ...mehr });

// Like the hub: signing pays at once and notes the days away, then there is a rest of 30 days. Offers that have expired go.
function hub(u, s) {
  Object.assign(u.engine, {
    sponsorsOpen: () => true, agentOf: (st) => (st.agent ? { tier: st.agent.tier, name: 'Jonas', pay: 0.1, bids: 2 } : null),
    mediaFreeOn: (st, p) => (p.mediaFreeOn > st.currentDate ? p.mediaFreeOn : null),
    refreshMediaOffers: (st) => { st.mediaOffers = st.mediaOffers.filter((o) => (o.accepted ? o.until : o.expires) >= st.currentDate); },
    acceptMediaOffer(st, id) {
      const o = st.mediaOffers.find((x) => x.id === id), p = spieler(st, ICH);
      if (!o || o.accepted || o.expires < st.currentDate || u.engine.mediaFreeOn(st, p) || R.fehlt(p.absence, st.currentDate)) return { ok: false, error: 'hub says no' };
      const n = o.kind === 'campaign' ? o.weeks * 7 : o.days, until = R.plusTage(st.currentDate, n - 1);
      p.absence = { since: st.currentDate, until, days: n, weekendsOnly: o.kind === 'campaign', media: true, brand: o.brandName };
      p.mediaFreeOn = R.plusTage(until, 31);
      st.wallet.balance += o.fee;
      Object.assign(o, { accepted: true, until });
      return { ok: true };
    },
  });
  const { advance } = u.engine;
  u.engine.advance = (st, ...a) => { const r = advance(st, ...a); u.engine.refreshMediaOffers(st); return r; };
  s.mediaOffers = [];
}
function bereit(aenderung = () => {}) {
  const x = start((s, u) => { hub(u, s); aenderung(s, u); });
  assert.deepEqual(x.tu({ art: 'start' }), { ok: true });
  ohnePartner(x);
  x.s.inbox = [];
  const rl = x.s.rlhu, sp = rl.sponsor;
  const bis = (tag) => { for (let i = 0; i < 300 && x.s.currentDate < tag; i++) { const r = x.weiter(); if (r.stopped === 'matchday') x.s.fixtures = x.s.fixtures.filter((f) => f.id !== r.fixtureId); } assert.ok(x.s.currentDate >= tag); };
  const kennt = (k, p) => { sp.marken[k] = { p, seit: HEUTE }; };
  const biete = (mehr) => { const o = job(mehr); x.s.mediaOffers.push(o); x.tu({ art: 's-blick' }); return o; };
  const vertrag = (k, mehr = {}, platz = MARKEN[k].h ? 0 : 1) => (rl.partner.ich.plaetze[platz] = { k, v: MARKEN[k].v, seit: HEUTE, ende: '2028-05-31', lohn: 1000, raten: 3, stufe: 1, ziel: { g: 'shows', n: 99 }, sicher: 0, start: 0, r: 0, st: 'laeuft', ...mehr });
  const aufgabe = (v, art, mehr = {}) => (v.auf = { monat: '2028-02', art, n: S.AUFGABEN[art].n, start: 0, bis: '2028-02-29', st: 'offen', ...mehr });
  return { ...x, rl, sp, bis, kennt, biete, vertrag, aufgabe, geld: () => x.s.wallet.balance, post: () => x.s.inbox.map((m) => m.title), p: (k) => S.punkte(rl, k) };
}

// ---- Relationship ----
test('levels by points, the ambassador has to say yes and two are the most', () => {
  const x = bereit();
  const stufen = [0, 1, 2, 5, 6, 14, 15, 30].map((p) => { x.kennt('h-ikeo', p); return R.stufe(x.rl, 'h-ikeo'); });
  assert.deepEqual(stufen, [0, 0, 1, 1, 2, 2, 2, 2]);
  assert.deepEqual([[0, 2], [3, 3], [7, 5], [15, 0]].map(([p]) => { x.kennt('h-ikeo', p); return S.fehlen(x.rl, 'h-ikeo'); }), [2, 3, 8, 0]);
  for (const k of ['flinqo', 'zingaroo', 'orbunkel']) x.kennt(k, 15);
  assert.equal(x.tu({ art: 's-bot', k: 'flinqo' }).ok, true);
  assert.equal(x.tu({ art: 's-bot', k: 'flinqo' }).ok, false, 'already');
  assert.equal(x.tu({ art: 's-bot', k: 'zingaroo' }).ok, true);
  assert.equal(x.tu({ art: 's-bot', k: 'orbunkel' }).ok, false, 'only two');
  assert.equal(R.stufe(x.rl, 'zingaroo'), 3);
  assert.equal(S.fehlen(x.rl, 'zingaroo'), null);
  assert.ok(R.hat(x.rl, 'aktion'), 'the benefit without a contract');
  assert.equal(x.tu({ art: 's-botweg', k: 'zingaroo' }).ok, true);
  assert.equal(R.hat(x.rl, 'aktion'), false);
  assert.equal(x.tu({ art: 's-bot', k: 'quillhopper' }).ok, false, 'a brand that hardly knows me');
  assert.equal(x.tu({ art: 's-bot', k: 'constructor' }).ok, false);
});

test('the contracts from before count, goals and their end change the relationship', () => {
  const x = start((s, u) => hub(u, s));
  x.tu({ art: 'start' });
  const rl = x.s.rlhu;
  rl.partner.ich.plaetze = [{ k: 'flinqo', v: 'zuschauer', seit: '2027-12-01', ende: '2028-05-31', lohn: 1000, raten: 3, stufe: 1, ziel: { g: 'shows', n: 3 }, sicher: 0, start: 0, r: 2, st: 'laeuft' }, null, null];
  delete rl.sponsor;
  delete rl.partner.zaehler.mans;
  rl.v = 4;
  x.tu({ art: 's-blick' });
  assert.deepEqual([rl.v, rl.sponsor.marken.flinqo.p, rl.partner.zaehler.mans], [R.STAND, 8, 0]);
  assert.equal(rl.partner.ich.plaetze[0].k, 'flinqo');
  assert.equal(R.stufe(rl, 'flinqo'), 2);
  x.tu({ art: 'p-ende', platz: 0 });
  assert.equal(rl.sponsor.marken.flinqo.p, 5, 'ended early');
});

test('a reached goal is worth 3 points, a missed one costs 2, never below 0', () => {
  for (const [n, anfang, danach] of [[1, 4, 7], [99, 4, 2], [99, 1, 0]]) {
    const x = bereit();
    x.kennt('flinqo', anfang);
    Object.assign(x.vertrag('flinqo', { ende: '2028-02-24', ziel: { g: 'shows', n }, raten: 0 }));
    x.rl.partner.zaehler.shows = 1;
    x.bis('2028-02-25');
    assert.equal(x.p('flinqo'), danach);
  }
});

test('a regular pays 10 percent more in a new contract, an ambassador 25', () => {
  const x = bereit(), P = require('../addon/partner.js')(R, MARKEN), lohn = () => P.lohn(x.s, 'flinqo', x.rl), normal = lohn();
  x.kennt('flinqo', 6);
  assert.equal(lohn(), Math.round(normal * 1.1 / 100) * 100);
  x.sp.botschafter.push({ k: 'flinqo', v: 'zuschauer' });
  assert.ok(Math.abs(lohn() - normal * 1.25) <= 100);
});

test('whoever falls below regular is no ambassador anymore', () => {
  const x = bereit();
  x.kennt('flinqo', 8);
  x.sp.botschafter.push({ k: 'flinqo', v: 'zuschauer', seit: HEUTE });
  x.vertrag('flinqo');
  x.tu({ art: 'p-ende', platz: 0 });
  assert.deepEqual([x.p('flinqo'), x.sp.botschafter], [5, []]);
});

// ---- Brands of the hub as partners ----
test('a brand of the hub becomes a possible partner once it is a regular, and is always the same one', () => {
  const x = bereit(), P = require('../addon/partner.js')(R, MARKEN);
  const o = x.biete();
  x.tu({ art: 's-ja', id: o.id });
  assert.deepEqual({ ...x.sp.hub['h-ikeo'] }, { n: 'IKEO', f: '#0058A3', i: '#FFDA1A' });
  x.rl.partner.ich.pause = {};
  assert.equal(P.kandidaten(x.s, x.rl, 'ich', HEUTE).includes('h-ikeo'), false);
  x.kennt('h-ikeo', 6);
  x.rl.partner.ich.plaetze = [null, null, null];
  const a = MARKEN['h-ikeo'];
  assert.ok(P.kandidaten(x.s, x.rl, 'ich', HEUTE).includes('h-ikeo'));
  assert.deepEqual(a, S.ausHub('h-ikeo', x.sp.hub['h-ikeo']));
  const b = P.angebot(x.s, x.rl, 'h-ikeo', HEUTE);
  assert.ok(b.lohn > 0 && b.ziele.length === 3 && P.ZIELE.includes(b.ziele[0].g));
  assert.equal(x.start, undefined);
  delete MARKEN['h-ikeo'];
});

test('asking a partner for more money: from known on, one try per offer', () => {
  let ja = 0;
  for (let i = 0; i < 40; i++) {
    const x = bereit((s) => { s.startDate = `2026-${String(i % 12 + 1).padStart(2, '0')}-${String(i % 28 + 1).padStart(2, '0')}`; }), o = { k: 'nappalo', v: MARKEN.nappalo.v, tag: HEUTE, bis: '2028-03-08', ende: '2028-05-31', lohn: 2000, sicher: 2, ziele: [2, 3, 4].map((n) => ({ g: 'shows', n })) };
    x.rl.partner.ich.angebote.push(o);
    assert.equal(x.tu({ art: 's-rede', k: 'nappalo' }).ok, false, 'does not know me');
    x.kennt('nappalo', 2);
    assert.equal(x.tu({ art: 's-rede', k: 'nappalo' }).ok, true);
    assert.equal(o.lohn, o.rede.ok ? 2300 : 2000);
    assert.equal(x.tu({ art: 's-rede', k: 'nappalo' }).ok, false);
    ja += o.rede.ok ? 1 : 0;
    x.tu({ art: 'p-ja', k: 'nappalo', stufe: 1 });
    assert.equal(x.rl.partner.ich.plaetze[1].lohn, o.lohn);
    assert.equal(x.p('nappalo'), 4, 'a new contract brings 2 points');
  }
  assert.ok(ja > 8 && ja < 30, String(ja));
});

// ---- Jobs ----
test('a tournament that is decided cannot be missed anymore, nor one the club does not play', () => {
  const x = bereit((s) => { s.currentDate = '2028-02-22'; }), o = x.biete();
  assert.deepEqual(S.stoesse(x.s, o), [], 'the last day of the Lyon Major');
  x.s.events.push({ id: 207, kind: 'major', name: 'Elsewhere', startDate: '2028-02-22', endDate: '2028-02-25', stage: 'groups', field: [13, 14] });
  assert.deepEqual(S.stoesse(x.s, o), []);
  x.s.events.at(-1).field.push(MEIN);
  assert.deepEqual(S.stoesse(x.s, o).map((t) => t.name), ['Elsewhere']);
});

test('signing a job pays once, notes the days away and the brand knows me then', () => {
  const x = bereit(), o = x.biete(), geld = x.geld();
  assert.deepEqual(x.tu({ art: 's-ja', id: o.id }), { ok: true });
  assert.equal(x.geld() - geld, 20000);
  assert.deepEqual([spieler(x.s, ICH).absence.until, x.p('h-ikeo'), x.sp.geld.n], ['2028-02-24', 3, 20000]);
  assert.match(x.post().join(), /IKEO kennt dich jetzt/);
  assert.equal(x.tu({ art: 's-ja', id: o.id }).ok, false, 'only once');
  const zwei = x.biete({ brandId: 'nyke', brandName: 'Nyke' });
  assert.deepEqual(x.tu({ art: 's-ja', id: zwei.id }), { ok: false, error: 'hub says no' }, 'the reason comes from the hub');
  assert.equal(x.geld() - geld, 20000);
  delete MARKEN['h-ikeo'];
});

test('the fee follows the relationship, from the number of the hub, again and again', () => {
  const x = bereit(), o = x.biete();
  assert.deepEqual([o.fee, o.rlhu], [20000, undefined], 'a new brand: untouched');
  x.kennt('h-ikeo', 6);
  for (let i = 0; i < 3; i++) x.tu({ art: 's-blick' });
  assert.deepEqual([o.fee, o.rlhu.grund], [22000, 20000]);
  x.sp.botschafter.push({ k: 'h-ikeo', v: 'clip' });
  x.engine.refreshMediaOffers(x.s);
  assert.equal(o.fee, 25000, 'also when the hub fills up its offers');
  x.sp.botschafter = [];
  x.kennt('h-ikeo', 0);
  x.tu({ art: 's-blick' });
  assert.equal(o.fee, 20000);
});

test('negotiating: only from "known" on, once, and the same answer for the same offer', () => {
  const x = bereit();
  const neu = x.biete();
  assert.equal(x.tu({ art: 's-rede', id: neu.id, was: 'geld' }).ok, false);
  x.kennt('h-ikeo', 2);
  let ja = 0, nein = 0;
  for (let i = 0; i < 200; i++) {
    const o = x.biete({ brandName: 'IKEO' }), zwilling = { ...o };
    assert.equal(x.tu({ art: 's-rede', id: o.id, was: 'geld' }).ok, true);
    if (o.rlhu.v.ok) { ja++; assert.equal(o.fee, 23000); } else { nein++; assert.deepEqual([o.fee, o.days], [20000, 2], 'the offer stays as it is'); }
    assert.equal(x.tu({ art: 's-rede', id: o.id, was: 'kurz' }).ok, false, 'one try');
    x.s.mediaOffers = [zwilling];
    x.tu({ art: 's-rede', id: o.id, was: 'geld' });
    assert.equal(zwilling.rlhu.v.ok, o.rlhu.v.ok);
    x.s.mediaOffers = [];
  }
  assert.ok(ja > 65 && ja < 115, `${ja} of 200, the chance is 45 %`);
  assert.ok(nein > 0);
});

test('the chance grows with the relationship and with the agent', () => {
  const x = bereit(), o = x.biete(), c = (was) => Math.round(S.chance(x.rl, o, was) * 100);
  x.kennt('h-ikeo', 2);
  assert.deepEqual(['geld', 'kurz', 'spaeter'].map(c), [45, 60, 75]);
  x.kennt('h-ikeo', 6);
  assert.deepEqual(['geld', 'kurz', 'spaeter'].map(c), [55, 70, 85]);
  x.s.agent = { tier: 'pike' };
  x.tu({ art: 's-blick' });
  assert.deepEqual({ ...x.sp.berater }, { tier: 'pike', name: 'Jonas', pay: 0.1, bids: 2 });
  assert.deepEqual(['geld', 'kurz', 'spaeter'].map(c), [65, 80, 95]);
});

// An offer whose negotiation goes well
function verhandelt(x, was, mehr = {}, ab) {
  x.kennt('h-ikeo', 2);
  for (let i = 0; i < 60; i++) {
    const o = x.biete(mehr);
    assert.equal(x.tu({ art: 's-rede', id: o.id, was, ab }).ok, true);
    if (o.rlhu.v.ok) return o;
    x.s.mediaOffers = [];
  }
  return assert.fail('never a yes');
}

test('shorter: one day less, one weekend less, or the weekend of the tournament off', () => {
  const x = bereit();
  assert.equal(verhandelt(x, 'kurz').days, 1);
  x.s.mediaOffers = [];
  const eins = x.biete({ days: 1 });
  assert.equal(x.tu({ art: 's-rede', id: eins.id, was: 'kurz' }).ok, false, 'not less than one day');
  x.s.mediaOffers = [];
  const kampagne = verhandelt(x, 'kurz', { kind: 'campaign', weeks: 1 + 1, days: 0 });
  assert.deepEqual([kampagne.weeks, kampagne.rlhu.frei], [2, true], '4 and 5 March are the 1v1 Open');
  assert.deepEqual(S.tage(x.s, kampagne), ['2028-02-26', '2028-02-27']);
  assert.deepEqual([S.wochenenden(x.s, kampagne), S.stoesse(x.s, kampagne)], [1, []]);
});

test('a campaign leaves the tournament out: the player is there for it and away again afterwards', () => {
  const x = bereit((s) => { s.events = s.events.filter((e) => e.id !== 205); });
  x.bis('2028-03-15');
  const o = verhandelt(x, 'kurz', { kind: 'campaign', weeks: 3, days: 0, expires: '2028-03-25' }), ich = () => spieler(x.s, ICH);
  assert.equal(x.tu({ art: 's-ja', id: o.id }).ok, true);
  const weg = [];
  while (x.s.currentDate < '2028-04-06') { if (R.fehlt(ich().absence, x.s.currentDate)) weg.push(x.s.currentDate); x.bis(R.plusTage(x.s.currentDate, 1)); }
  assert.deepEqual(weg, ['2028-03-18', '2028-03-19', '2028-04-01', '2028-04-02'], 'Open 4 is from 25 to 27 March');
  assert.equal(x.sp.frei, null, 'tidied up');
});

test('later: the job waits for its day, blocks others and then starts by itself', () => {
  const x = bereit(), tage = S.starttage(x.s, job());
  assert.equal(tage[0].tag, '2028-02-24');
  assert.deepEqual(tage.find((d) => d.tag === '2028-03-03').stoss.map((t) => t.name), ['RLCS 1v1 Open']);
  assert.ok(S.starttage(x.s, job({ kind: 'campaign', weeks: 2 })).every((d) => new Date(`${d.tag}T12:00Z`).getUTCDay() === 6));
  const o = verhandelt(x, 'spaeter', {}, '2028-03-08'), geld = x.geld();
  assert.equal(x.tu({ art: 's-rede', id: o.id, was: 'spaeter', ab: '2029-01-01' }).ok, false);
  assert.equal(x.tu({ art: 's-ja', id: o.id }).ok, true);
  assert.deepEqual([x.geld(), x.sp.termin.ab, spieler(x.s, ICH).absence], [geld, '2028-03-08', null]);
  const b = x.biete({ brandId: 'nyke', brandName: 'Nyke' });
  assert.match(x.tu({ art: 's-ja', id: b.id }).error, /schon/);
  x.bis('2028-03-07');
  assert.equal(x.geld(), geld);
  x.bis('2028-03-08');
  assert.deepEqual([x.geld() - geld, x.sp.termin, spieler(x.s, ICH).absence.until], [20000, null, '2028-03-09']);
  assert.equal(x.p('h-ikeo'), 5);
});

test('an agreed job can be called off, and is gone if the player cannot be there', () => {
  const x = bereit();
  let o = verhandelt(x, 'spaeter', {}, '2028-03-08');
  x.tu({ art: 's-ja', id: o.id });
  assert.equal(x.tu({ art: 's-weg' }).ok, true);
  assert.deepEqual([x.sp.termin, x.p('h-ikeo'), S.offeneAuftraege(x.s)], [null, 0, []]);
  assert.equal(x.tu({ art: 's-weg' }).ok, false);
  o = verhandelt(x, 'spaeter', {}, '2028-03-08');
  x.tu({ art: 's-ja', id: o.id });
  spieler(x.s, ICH).absence = { cat: 'injury', until: '2028-03-20' };
  const geld = x.geld();
  x.bis('2028-03-09');
  assert.deepEqual([x.sp.termin, x.geld(), x.p('h-ikeo')], [null, geld, 2]);
  assert.match(x.post().join(), /Auftrag mit IKEO/);
});

test('turning down takes the offer off the list, broken requests change nothing', () => {
  const x = bereit(), o = x.biete();
  const vorher = JSON.stringify(x.s);
  for (const a of [{ art: 's-ja' }, { art: 's-ja', id: 'x' }, { art: 's-nein', id: 1 }, { art: 's-rede', id: o.id, was: 'constructor' }, { art: 's-post', platz: 7 }, { art: 's-post' }, { art: 's-bot' }, { art: 's-botweg', k: 'flinqo' }, { art: 's-weg' }]) assert.equal(x.tu(a).ok, false, JSON.stringify(a));
  assert.equal(JSON.stringify(x.s), vorher);
  assert.equal(x.tu({ art: 's-nein', id: o.id }).ok, true);
  assert.deepEqual([S.offeneAuftraege(x.s), x.p('h-ikeo'), x.s.mediaOffers.length], [[], 0, 1], 'the place stays taken, otherwise the hub would fill it up at once');
  assert.equal(x.tu({ art: 's-ja', id: o.id }).ok, false);
});

// ---- Found in the review ----
test('a job taken in the evening of a tournament day begins tomorrow, the matches of today are not missed', () => {
  const x = bereit(), o = x.biete(), ab = () => spieler(x.s, ICH).absence.since;
  const serie = (mehr) => x.s.fixtures.push({ id: 800, eventId: 203, date: HEUTE, homeId: MEIN, awayId: 10, played: true, games: [], homeWins: 1, awayWins: 0, ...mehr });
  serie({ kickoff: true });
  serie({ id: 801, duelId: 3 });
  x.tu({ art: 's-ja', id: o.id });
  assert.equal(ab(), HEUTE);
  Object.assign(spieler(x.s, ICH), { absence: null, mediaFreeOn: null });
  serie({ id: 802 });
  x.tu({ art: 's-ja', id: x.biete({ brandId: 'nyke', brandName: 'Nyke' }).id });
  assert.equal(ab(), '2028-02-24');
});

test('during the break a job can only start after it, and that is what the calendar check uses', () => {
  const x = bereit(), o = x.biete({ expires: '2028-04-20' });
  spieler(x.s, ICH).mediaFreeOn = '2028-03-07';
  assert.equal(S.starttage(x.s, o)[0].tag, '2028-03-07');
  assert.equal(S.beginn(x.s, o), '2028-03-07');
  x.kennt('h-ikeo', 2);
  assert.equal(x.tu({ art: 's-rede', id: o.id, was: 'spaeter', ab: '2028-03-01' }).ok, false);
  o.rlhu = { grund: 20000, v: { was: 'spaeter', ok: true }, ab: '2028-03-01' };
  assert.equal(x.tu({ art: 's-ja', id: o.id }).ok, false, 'agreed before the break began');
  spieler(x.s, ICH).mediaFreeOn = '2028-03-04';
  assert.deepEqual(S.stoesse(x.s, x.biete()).map((t) => t.name), ['RLCS 1v1 Open'], '4 and 5 March, not today');
});

test('the ambassador of a brand with a raffle gets it too', () => {
  const x = bereit();
  x.sp.botschafter.push({ k: 'crumbolt', v: 'verlosung', seit: HEUTE });
  x.kennt('crumbolt', 15);
  const vorher = spieler(x.s, ICH).followers;
  x.bis('2028-03-01');
  assert.equal(spieler(x.s, ICH).followers - vorher, 500 + Math.round(vorher * 0.003));
});

test('another day does not bring a second presented showmatch, and without the contract nobody presents', () => {
  const x = bereit();
  x.vertrag('zingaroo');
  const frage = (ids, tag) => ({ art: 'show', ids, partner: null, tag, bo: 3, marke: 'zingaroo' });
  const a = sicher(x, frage([26], '2028-03-08'));
  Object.assign(a, { st: 'declined', ersatz: '2028-03-09' });
  const b = sicher(x, frage([20], '2028-03-15'));
  assert.equal(x.tu({ art: 'ersatz', id: a.id }).ok, true);
  assert.deepEqual([a.marke, a.von, b.marke], [undefined, undefined, 'zingaroo']);
  x.bis('2028-02-24');
  const fx = x.s.fixtures.find((f) => f.rlhu === b.id);
  assert.equal(fx.von, 'Zingaroo');
  x.tu({ art: 'p-ende', platz: 0 });
  assert.deepEqual([b.marke, b.von, fx.von, R.partieArt(fx)], [undefined, undefined, undefined, 'Feer Showmatch']);
});

test('the post for a partner never costs followers', () => {
  const x = bereit((s, u) => { const { postTweet } = u.engine; u.engine.postTweet = (st, t) => { spieler(st, ICH).followers -= 1200; return postTweet(st, t); }; }), v = x.vertrag('flinqo'), vorher = spieler(x.s, ICH).followers;
  x.aufgabe(v, 'post');
  assert.equal(x.tu({ art: 's-post', platz: 0 }).ok, true);
  assert.equal(spieler(x.s, ICH).followers, vorher);
});

test('stepping down has a price, so ambassadors cannot be swapped before every job', () => {
  const x = bereit();
  x.kennt('flinqo', 40);
  x.tu({ art: 's-bot', k: 'flinqo' });
  x.tu({ art: 's-botweg', k: 'flinqo' });
  assert.equal(x.p('flinqo'), 10);
  assert.equal(x.tu({ art: 's-bot', k: 'flinqo' }).ok, false);
});

test('the red number: not for a job that is agreed already, and an invitation counts for two weeks', () => {
  const x = bereit(), o = x.biete();
  o.rlhu = { grund: 20000, sonder: { was: 'titel', name: 'Open 3' }, v: { was: 'spaeter', ok: true }, ab: '2028-03-08' };
  assert.equal(S.neu(x.s, x.rl), 1);
  x.tu({ art: 's-ja', id: o.id });
  assert.equal(S.neu(x.s, x.rl), 0);
  x.sp.marken.flinqo = { p: 15, seit: HEUTE, gefragt: HEUTE };
  assert.equal(S.neu(x.s, x.rl), 1);
  x.sp.marken.flinqo.gefragt = '2028-02-01';
  assert.equal(S.neu(x.s, x.rl), 0);
});

test('no brand offers a benefit that stays through an ambassador anyway, except the brand itself', () => {
  const x = bereit(), P = require('../addon/partner.js')(R, MARKEN);
  x.rl.partner.ich.pause = {};
  const gleich = Object.keys(MARKEN).filter((k) => MARKEN[k].s === 'ich' && MARKEN[k].v === MARKEN.flinqo.v);
  assert.ok(gleich.length > 1, gleich.join());
  x.s.players.find((p) => p.id === ICH).followers = 5000000;
  x.s.teams.find((c) => c.id === MEIN).region = 'na';
  assert.deepEqual(P.kandidaten(x.s, x.rl, 'ich', HEUTE).filter((k) => gleich.includes(k)), gleich);
  x.sp.botschafter.push({ k: 'flinqo', v: MARKEN.flinqo.v, seit: HEUTE });
  assert.deepEqual(P.kandidaten(x.s, x.rl, 'ich', HEUTE).filter((k) => gleich.includes(k)), ['flinqo']);
});

test('a job instead of a presented showmatch counts like calling it off', () => {
  const x = bereit();
  x.vertrag('zingaroo');
  x.kennt('zingaroo', 5);
  const e = sicher(x, { art: 'show', ids: [26], partner: null, tag: '2028-02-26', bo: 3, marke: 'zingaroo' });
  x.bis('2028-02-24');
  assert.equal(e.st, 'accepted');
  x.tu({ art: 's-ja', id: x.biete({ days: 4 }).id });
  x.bis('2028-02-25');
  assert.deepEqual([e.st, e.grund, x.p('zingaroo')], ['cancelled', 'away', 2]);
});

// ---- Tasks ----
test('every partner has another task of the month, paid once', () => {
  const x = bereit(), a = x.vertrag('flinqo', { lohn: 4500 }), b = x.vertrag('nappalo'), c = x.vertrag('gripmunk', {}, 2);
  x.bis('2028-03-01');
  const arten = [a, b, c].map((v) => v.auf.art);
  assert.equal(new Set(arten).size, 3);
  assert.ok([a, b, c].every((v) => v.auf.monat === '2028-03' && v.auf.bis === '2028-03-31' && v.auf.st === 'offen'));
  x.aufgabe(a, 'post', { monat: '2028-03' });
  const geld = x.geld(), posts = x.s.social.posts.length;
  assert.equal(x.tu({ art: 's-post', platz: 0 }).ok, true);
  assert.deepEqual([x.geld() - geld, x.s.social.posts.length - posts, x.p('flinqo'), a.auf.st], [900, 1, 1, 'fertig']);
  assert.match(x.s.social.posts[0].text, /Flinqo/);
  assert.equal(x.tu({ art: 's-post', platz: 0 }).ok, false, 'once');
  assert.equal(x.tu({ art: 's-post', platz: 1 }).ok, b.auf.art === 'post');
  x.bis('2028-04-01');
  assert.deepEqual([a.auf.monat, a.auf.st], ['2028-04', 'offen'], 'a new one every month');
});

test('a won scrim, a round of Mans and a won league match count for the tasks', () => {
  const x = bereit(), v = x.vertrag('nappalo');
  x.aufgabe(v, 'scrim');
  const e = sicher(x, { art: 'scrim', club: 13, tag: '2028-02-25', bo: 3, fokus: 'team' });
  x.rl.partner.ich.plaetze[1] = v;
  x.bis('2028-02-24');
  assert.equal(e.st, 'accepted');
  while (x.s.currentDate < '2028-02-25') x.weiter();
  const geld = x.geld();
  x.engine.simulateFixture(x.s, x.s.fixtures.find((f) => f.rlhu === e.id), x.rand);
  assert.deepEqual([v.auf.st, x.geld() - geld, x.rl.partner.zaehler.scrimsiege], ['fertig', 400, 1]);
  x.aufgabe(v, 'mans');
  x.rl.partner.zaehler.mans = 1;
  assert.equal(S.erledigt(x.rl, v.auf), 1);
  assert.equal(v.auf.st, 'offen', 'two rounds');
});

test('a contract signed late in the month gets its first task on the 1st', () => {
  const x = bereit(), o = { k: 'nappalo', v: MARKEN.nappalo.v, tag: HEUTE, bis: '2028-03-08', ende: '2028-05-31', lohn: 1500, sicher: 2, ziele: [2, 3, 4].map((n) => ({ g: 'shows', n })) };
  x.rl.partner.ich.angebote.push(o);
  x.tu({ art: 'p-ja', k: 'nappalo', stufe: 1 });
  assert.equal(x.rl.partner.ich.plaetze[1].auf, undefined, 'only six days left');
  x.bis('2028-03-01');
  assert.equal(x.rl.partner.ich.plaetze[1].auf.monat, '2028-03');
});

// ---- Special offers ----
const sieg = (x, mehr = {}) => { x.rl.partner.turniere.push({ id: 203, von: '2028-02-18', platz: 1, clubId: MEIN, dabei: true, ...mehr }); };
test('after a title the brand that likes me most raises its offer, once per tournament', () => {
  const x = bereit();
  x.kennt('h-nyke', 3);
  x.biete({ fee: 90000 });
  const o = x.biete({ brandId: 'nyke', brandName: 'Nyke' });
  sieg(x);
  x.bis('2028-02-24');
  assert.deepEqual([o.fee, { ...o.rlhu.sonder }, o.expires], [32000, { was: 'titel', name: 'Lyon Major' }, '2028-02-29']);
  assert.match(x.post().join(), /Nyke/);
  assert.equal(S.neu(x.s, x.rl), 1);
  x.bis('2028-02-26');
  assert.equal(x.s.mediaOffers.filter((y) => y.rlhu && y.rlhu.sonder).length, 1);
});

test('an MVP is worth it too, a title without me or second place is not', () => {
  const x = bereit();
  const o = x.biete();
  sieg(x, { dabei: false });
  sieg(x, { id: 202, platz: 2 });
  x.bis('2028-02-24');
  assert.equal(o.rlhu, undefined);
  (spieler(x.s, ICH).awards ||= []).push({ kind: 'mvp', season: 2 });
  x.bis('2028-02-25');
  assert.equal(o.rlhu.sonder.was, 'mvp');
});

test('without any job a brand asks to be my partner and pays 30 percent more', () => {
  const x = bereit();
  x.rl.partner.ich.pause = {};
  sieg(x);
  x.bis('2028-02-24');
  const [o] = x.rl.partner.ich.angebote.filter((y) => y.sonder), P = require('../addon/partner.js')(R, MARKEN);
  assert.equal(o.lohn, Math.round(P.lohn(x.s, o.k, x.rl) * 1.3 / 100) * 100);
});

// ---- Presented showmatches ----
test('a partner presents a showmatch: name, fee, points, once a month', () => {
  const x = bereit(), v = x.vertrag('zingaroo');
  x.aufgabe(v, 'show');
  const frage = { art: 'show', ids: [26], partner: null, tag: '2028-02-26', bo: 3 };
  assert.equal(x.tu({ ...frage, marke: 'flinqo' }).ok, false, 'not my partner');
  const e = sicher(x, { ...frage, marke: 'zingaroo' });
  assert.deepEqual([e.marke, e.von], ['zingaroo', 'Zingaroo']);
  assert.deepEqual(S.praesentierbar(x.rl, '2028-02-28'), [], 'once a month');
  assert.deepEqual(S.praesentierbar(x.rl, '2028-03-02'), ['zingaroo']);
  const mit = R.showErtrag(x.s, x.rl, e), ohne = R.showErtrag(x.s, x.rl, { ...e, marke: undefined });
  assert.ok(Math.abs(mit.niederlage.geld / ohne.niederlage.geld - 1.375) < 0.05 && Math.abs(mit.zuschauer / ohne.zuschauer - 1.1) < 0.01);
  while (x.s.currentDate < '2028-02-26') x.weiter();
  const fx = x.s.fixtures.find((f) => f.rlhu === e.id);
  assert.equal(x.scorebug.specFor({ state: x.s, fx }).header[0], 'ZINGAROO SHOWMATCH');
  assert.equal(R.partieArt(fx), 'Zingaroo Showmatch');
  x.engine.simulateFixture(x.s, fx, x.rand);
  assert.deepEqual([x.p('zingaroo'), v.auf.st], [3, 'fertig'], '2 for the win, 1 for the task');
});

test('calling off a presented showmatch costs three points', () => {
  const x = bereit();
  x.vertrag('zingaroo');
  x.kennt('zingaroo', 5);
  const e = sicher(x, { art: 'show', ids: [26], partner: null, tag: '2028-02-28', bo: 3, marke: 'zingaroo' });
  x.bis('2028-02-24');
  assert.equal(e.st, 'accepted');
  assert.equal(x.tu({ art: 'weg', id: e.id, warum: 'technik' }).ok, true);
  assert.equal(x.p('zingaroo'), 2);
});

// ---- Agent ----
test('with a good agent new partners ask more often', () => {
  const montage = (tier) => { let n = 0; for (let i = 0; i < 30; i++) { const x = bereit((s) => { s.startDate = `2026-10-${String(i + 1).padStart(2, '0')}`; if (tier) s.agent = { tier }; }); x.rl.partner.ich.pause = {}; x.bis('2028-02-29'); n += x.rl.partner.ich.angebote.length; } return n; };
  const ohne = montage(null), mit = montage('hale');
  assert.ok(ohne >= 6 && ohne <= 18, String(ohne));
  assert.ok(mit >= 19, `${mit} with an agent, ${ohne} without`);
});

test('every text of the messages is there in all languages', () => {
  const quelle = require('node:fs').readFileSync(require.resolve('../addon/sponsoren-ablauf.js'), 'utf8');
  const texte = [...quelle.matchAll(/(?:satz|merke)\((?:[^'()]*, )?'([^']+)'/g)].map((m) => m[1]);
  assert.ok(texte.length >= 12);
  assert.deepEqual(texte.filter((x) => !worte[x]), []);
});

test('without the jobs of the hub everything else works', () => {
  const x = start();
  assert.deepEqual(x.tu({ art: 'start' }), { ok: true });
  for (let i = 0; i < 10; i++) x.weiter();
  assert.deepEqual(x.logs, []);
  assert.equal(x.tu({ art: 's-ja', id: 1 }).ok, false);
});
