'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const { MARKEN } = require('../addon/marken.js');
const P = require('../addon/partner.js')(R, MARKEN);
const { laufend, ICH, MEIN } = require('./laufend.js');

const HEUTE = '2028-02-23';
const ich = (s) => s.players.find((p) => p.id === ICH);
const seite = (mehr) => ({ plaetze: [null, null, null], angebote: [], pause: {}, ...mehr });
const zaehler = (mehr) => ({ siege: 0, clubsiege: 0, tore: 0, vorlagen: 0, paraden: 0, shows: 0, rivale: 0, scrims: 0, ...mehr });
const daten = (mehr = {}, rest = {}) => ({ rivalen: {}, extra: {}, zoff: {}, rivalenListe: [], camps: 0, ...rest, partner: { ich: seite(), club: seite({ empf: null }), zaehler: zaehler(), form: { ich: [], club: [] }, turniere: [], ...mehr } });
const vertrag = (k, mehr = {}) => ({ k, v: MARKEN[k].v, seit: HEUTE, ende: '2028-05-31', lohn: 1000, raten: 3, stufe: 1, ziel: { g: 'siege', n: 9 }, sicher: 3, start: 0, r: 0, st: 'laeuft', ...mehr });
// One more certain Open after Open 4, which is in the shared test career.
const mitOpen5 = (s) => { s.events.find((e) => e.id === 205).field = [MEIN, 13]; return s; };

test('a contract ends on the last day of the third or sixth month', () => {
  assert.deepEqual([P.vertragsende(HEUTE, 3), P.vertragsende(HEUTE, 6), P.vertragsende('2028-11-30', 3), P.vertragsende('2028-10-01', 3)], ['2028-05-31', '2028-08-31', '2029-02-28', '2029-01-31']);
  assert.deepEqual([P.raten(HEUTE, '2028-05-31'), P.raten('2028-03-05', '2028-05-31'), P.raten('2028-11-30', '2029-02-28')], [3, 2, 3]);
});

test('the pay follows the root of the followers', () => {
  const s = laufend();
  ich(s).followers = 338256;
  for (const p of s.players) if (p.teamId === MEIN && p.id !== ICH) p.followers = 30009;
  assert.deepEqual(['flinqo', 'tidewick', 'thumblewick', 'torvanta', 'bytebadger'].map((k) => P.lohn(s, k)), [4500, 3900, 1700, 2900, 1100]);
  ich(s).followers = 100;
  assert.equal(P.lohn(s, 'crumbolt'), 200, 'nobody gets less');
  s.economy = 'classic';
  assert.equal(P.lohn(s, 'crumbolt'), 6000, 'without the real economy everything is 30 times as much');
});

test('the bonus is one, two or four months', () => {
  assert.deepEqual([0, 1, 2].map((stufe) => P.bonus({ lohn: 1500, stufe })), [1500, 3000, 6000]);
});

test('only certain tournaments count', () => {
  const s = laufend(), n = (ende, tag = HEUTE) => P.sichere(s, tag, ende);
  assert.equal(n('2028-05-31'), 2, 'one with its field, one Open without');
  assert.equal(n('2028-03-26'), 0, 'it has to be over in time');
  assert.equal(n('2028-05-31', '2028-03-25'), 1, 'what has started no longer counts');
  assert.equal(n('2028-12-31'), 2, 'Worlds is not certain');
  s.events.find((e) => e.id === 206).field = [MEIN];
  assert.equal(n('2028-12-31'), 3, 'until the field is known');
  s.events.find((e) => e.id === 204).field = [13, 14];
  assert.equal(n('2028-05-31'), 0, 'not in the last Open, so not in the next one either');
  s.events = [{ id: 1, kind: 'open', name: 'Open 1', startDate: '2028-11-01', endDate: '2028-11-03', stage: 'pending' }];
  assert.equal(n('2028-12-31'), 0);
  s.seasonHistory[0].events = [{ id: 250, kind: 'open', startDate: '2027-04-01', field: [MEIN], regionId: 'sam' }, { id: 251, kind: 'open', startDate: '2027-04-05', field: [1], regionId: 'eu' }];
  assert.equal(n('2028-12-31'), 1, 'the last Open of my region in the season before');
});

test('the goal follows the recent form', () => {
  const s = mitOpen5(laufend());
  s.events.push({ id: 207, kind: 'open', name: 'Open 6', startDate: '2028-04-22', endDate: '2028-04-24', stage: 'pending' });
  const form = { ich: [{ siege: 5, tore: 17, vorlagen: 4, paraden: 6, platz: 1 }, { siege: 4, tore: 17.5, vorlagen: 5, paraden: 6, platz: 1 }], club: [{ siege: 2, platz: 4 }] };
  const z = (k, ende = '2028-05-31', rl = daten({ form })) => P.ziele(s, rl, k, HEUTE, ende);
  assert.deepEqual(z('nappalo').map((x) => x.n), [5, 7, 9], 'never more than 3.5 wins per tournament');
  assert.deepEqual(z('thumblewick'), [{ g: 'tore', n: 25 }, { g: 'tore', n: 36 }, { g: 'tore', n: 46 }]);
  assert.deepEqual(z('fizzlewood').map((x) => x.n), [3, 4, 5], 'the club has its own form');
  assert.deepEqual(z('nappalo', undefined, daten()).map((x) => x.n), [2, 3, 4], 'small default numbers without any tournament');
});

test('places get harder with a better average', () => {
  const s = mitOpen5(laufend());
  const z = (platz) => P.ziele(s, daten({ form: { ich: [{ platz }], club: [] } }), 'duskpaw', HEUTE, '2028-05-31').map((x) => [x.top, x.n]);
  assert.deepEqual(z(1.25), [[2, 1], [1, 1], [1, 2]]);
  assert.deepEqual(z(3), [[4, 1], [2, 1], [1, 1]]);
  assert.deepEqual(z(7), [[8, 1], [4, 1], [2, 1]]);
  assert.deepEqual(z(12), [[16, 1], [8, 1], [4, 1]]);
});

test('with fewer than two certain tournaments the player has to find followers and the club plays scrims', () => {
  const s = laufend();
  s.events = s.events.filter((e) => e.id !== 205);
  ich(s).followers = 338256;
  assert.deepEqual(P.ziele(s, daten(), 'tidewick', HEUTE, '2028-08-31'), [{ g: 'follower', n: 41000 }, { g: 'follower', n: 61000 }, { g: 'follower', n: 81000 }]);
  assert.deepEqual(P.ziele(s, daten(), 'stitchmoor', HEUTE, '2028-08-31').map((x) => [x.g, x.n]), [['scrims', 8], ['scrims', 12], ['scrims', 18]]);
  assert.deepEqual(P.ziele(s, daten(), 'hushmoth', HEUTE, '2028-05-31').map((x) => x.n), [2, 3, 4]);
  assert.deepEqual(P.ziele(s, daten(), 'zingaroo', HEUTE, '2028-08-31').map((x) => x.n), [4, 6, 8], 'twice for six months');
  assert.deepEqual(P.ziele(s, daten(), 'rumblepelt', HEUTE, '2028-05-31').map((x) => x.n), [1, 2, 3]);
});

test('the three levels are never the same', () => {
  const s = mitOpen5(laufend());
  assert.deepEqual(P.ziele(s, daten({ form: { ich: [{ siege: 0.5 }], club: [] } }), 'nappalo', HEUTE, '2028-05-31').map((x) => x.n), [1, 2, 3]);
  ich(s).followers = 50;
  assert.deepEqual(P.ziele(s, daten(), 'loopadoo', HEUTE, '2028-05-31').map((x) => x.n), [10, 20, 30]);
  for (let schnitt = 0; schnitt < 6; schnitt += 0.1) {
    const [a, b, c] = P.ziele(mitOpen5(laufend()), daten({ form: { ich: [{ tore: schnitt }], club: [] } }), 'thumblewick', HEUTE, '2028-05-31').map((x) => x.n);
    assert.ok(a >= 1 && a < b && b < c, `${a}, ${b}, ${c} at ${schnitt.toFixed(1)} goals per tournament`);
  }
});

test('how far a contract is', () => {
  const s = laufend(), t = (id, von, platz, dabei = true) => ({ id, von, platz, clubId: MEIN, dabei });
  const rl = daten({ zaehler: zaehler({ siege: 12, clubsiege: 20, tore: 40 }), turniere: [t(1, HEUTE, 1), t(2, '2028-03-25', 2), t(3, '2028-04-08', 2, false), t(4, '2028-04-22', null)] });
  const stand = (g, start, sp = 'ich', top) => P.stand(s, rl, sp, vertrag('nappalo', { ziel: { g, n: 5, top }, start }));
  assert.deepEqual([stand('siege', 10), stand('siege', 15, 'club'), stand('tore', 40)], [2, 5, 0]);
  assert.equal(stand('platz', 0, 'ich', 2), 1, 'started after the signature, and the player was there');
  assert.equal(stand('platz', 0, 'club', 2), 2);
  ich(s).followers = 1000;
  assert.deepEqual([stand('follower', 400), stand('follower', 1500)], [600, 0]);
  assert.deepEqual([P.startwert(s, rl, 'ich', 'siege'), P.startwert(s, rl, 'club', 'siege'), P.startwert(s, rl, 'ich', 'follower'), P.startwert(s, rl, 'ich', 'platz')], [12, 20, 1000, 0]);
});

test('a goal shrinks when the club plays fewer tournaments than planned, and never grows', () => {
  const s = laufend();
  s.events = [];
  const t = (von) => ({ id: von, von, platz: 5, clubId: MEIN, dabei: true });
  const n = (ziel, gespielt, sicher = 3) => P.zielJetzt(s, daten({ turniere: gespielt.map(t) }), vertrag('nappalo', { ziel: { g: 'siege', n: ziel }, sicher })).n;
  const drei = ['2028-03-25', '2028-04-08', '2028-04-22'];
  assert.deepEqual([n(9, drei), n(9, drei.slice(1)), n(2, drei.slice(2)), n(9, [...drei, '2028-05-18'])], [9, 6, 1, 9]);
  assert.equal(n(9, [HEUTE, ...drei.slice(1)]), 6, 'one from before the signature does not help');
  assert.equal(P.zielJetzt(s, daten(), vertrag('hushmoth', { ziel: { g: 'shows', n: 3 } })).n, 3);
  assert.equal(P.ohneTurnier(s, daten(), vertrag('nappalo')), true);
  assert.equal(P.ohneTurnier(s, daten({ turniere: [t('2028-03-25')] }), vertrag('nappalo')), false);
  assert.equal(P.ohneTurnier(s, daten(), vertrag('hushmoth', { ziel: { g: 'shows', n: 3 } })), false);
  const laeuft = laufend();
  laeuft.events.find((e) => e.id === 204).stage = 'playoffs';
  laeuft.currentDate = '2028-03-26';
  assert.equal(P.zielJetzt(laeuft, daten(), vertrag('nappalo', { sicher: 2 })).n, 9, 'a tournament that is going on still counts');
});

test('what the brands look for, just below and just at the limit', () => {
  const marke = (art) => Object.keys(MARKEN).find((k) => MARKEN[k].sucht[0] === art);
  const will = (k, aendern = () => {}, rl = daten()) => { const s = laufend(); aendern(s, rl); return P.will(s, rl, k); };
  const paar = (k, unter, auf) => assert.deepEqual([will(k, unter), will(k, auf)], [false, true], k);
  paar('flinqo', (s) => { ich(s).followers = 99999; }, (s) => { ich(s).followers = 100000; });
  paar('quillhopper', (s) => { ich(s).rating = 84; }, (s) => { ich(s).rating = 85; });
  paar('tidewick', () => {}, (s) => { s.events[1].standings[1].placement = 1; s.events[1].standings[0].placement = 2; });
  paar('orbunkel', (s) => { ich(s).awards = [{ kind: 'mvp', season: 1 }]; }, (s) => { ich(s).awards = [{ kind: 'mvp', season: 2 }]; });
  paar('duskpaw', (s) => { s.events[1].field = [13]; }, () => {});
  paar('nappalo', (s) => { s.events[0].standings = [{ teamId: MEIN, placement: 5 }]; s.events[1].standings = []; }, (s) => { s.events[0].standings = [{ teamId: MEIN, placement: 4 }]; s.events[1].standings = []; });
  paar('rumblepelt', (s, rl) => { rl.rivalenListe = [30]; rl.rivalen = { 30: 9.7 }; }, (s, rl) => { rl.rivalenListe = [30]; rl.rivalen = { 30: 10 }; });
  paar('loopadoo', (s, rl) => { rl.partner.zaehler.shows = 1; }, (s, rl) => { rl.partner.zaehler.shows = 2; });
  paar('noodlarm', (s, rl) => { rl.partner.zaehler.scrims = 4; }, (s, rl) => { rl.partner.zaehler.scrims = 5; });
  paar('gondolux', () => {}, (s, rl) => { rl.camps = 1; });
  paar('tucanela', (s) => { ich(s).followers = 9999; }, (s) => { ich(s).followers = 10000; });
  paar('fjordelina', () => {}, (s) => { s.teams.find((c) => c.id === MEIN).region = 'eu'; });
  paar('kettlewisp', () => {}, (s) => { s.teams.find((c) => c.id === MEIN).region = 'mena'; });
  paar('stitchmoor', (s) => { for (const p of s.players) p.followers = 49999; }, (s) => { for (const p of s.players) p.followers = 50000; });
  paar('skyotter', (s) => { s.ranking = { [MEIN]: 5, 10: 6, 11: 6, 13: 6, 14: 6, 15: 6 }; for (let i = 0; i < 6; i++) { s.teams.push({ id: 900 + i, playerIds: [] }); s.ranking[900 + i] = 7; } }, (s) => { s.ranking = { [MEIN]: 5, 10: 6 }; });
  assert.ok(will(marke('nichts')));
  assert.equal(will('tidewick', (s) => { s.events = []; }), false, 'titles of an earlier season do not count');
});

test('who can ask: free place, no rest, no second brand with the same benefit', () => {
  const s = laufend(), K = (rl, sp = 'ich', tag = HEUTE) => P.kandidaten(s, rl, sp, tag);
  const alle = K(daten());
  for (const k of ['flinqo', 'quillhopper', 'zingaroo', 'glimmotter', 'hushmoth', 'nappalo', 'toastrich']) assert.ok(alle.includes(k), k);
  assert.ok(alle.every((k) => MARKEN[k].s === 'ich'));
  const belegt = (ende) => daten({ ich: seite({ plaetze: [vertrag('zingaroo', { ende }), null, null] }) });
  assert.ok(!K(belegt('2028-03-25')).some((k) => MARKEN[k].h), 'main place taken for more than 30 days');
  assert.ok(K(belegt('2028-03-20')).includes('flinqo'));
  assert.ok(K(daten({ ich: seite({ plaetze: [vertrag('zingaroo', { st: 'verfehlt' }), null, null] }) })).includes('flinqo'), 'a missed contract leaves the place free');
  assert.ok(!K(daten({ ich: seite({ plaetze: [vertrag('zingaroo', { st: 'geschafft', bis: '2028-04-30', neu: {} }), null, null] }) })).includes('flinqo'), 'reserved for the extension');
  const mitNappalo = K(daten({ ich: seite({ plaetze: [null, vertrag('nappalo'), null] }) }));
  assert.ok(!mitNappalo.includes('nappalo') && !mitNappalo.includes('toastrich') && mitNappalo.includes('hushmoth'));
  assert.ok(!K(daten({ ich: seite({ angebote: [{ k: 'nappalo', v: 'woche' }] }) })).includes('toastrich'));
  assert.ok(!K(daten({ ich: seite({ pause: { flinqo: '2028-02-24' } }) })).includes('flinqo'));
  assert.ok(K(daten({ ich: seite({ pause: { flinqo: HEUTE } }) })).includes('flinqo'));
});

test('an offer for a place that is still taken lasts until 14 days after it is free', () => {
  const s = laufend(), o = P.angebot(s, daten(), 'flinqo', HEUTE);
  assert.deepEqual([o.k, o.v, o.tag, o.bis, o.ende, o.ziele.length], ['flinqo', 'zuschauer', HEUTE, '2028-03-08', '2028-08-31', 3]);
  assert.equal(P.angebot(s, daten({ ich: seite({ plaetze: [vertrag('zingaroo', { ende: '2028-03-20' }), null, null] }) }), 'flinqo', HEUTE).bis, '2028-04-04');
});

test('the coach takes the recommendation from 50 trust, otherwise the best pay, and nothing that arrived today', () => {
  const s = laufend(), o = (k, lohn, tag = '2028-02-21') => ({ k, v: MARKEN[k].v, tag, lohn });
  const rl = (mehr = {}) => daten({ club: seite({ angebote: [o('rainbeaver', 900), o('mufflemole', 1100), o('torvanta', 2900, '2028-02-28')], empf: 'rainbeaver', ...mehr }) });
  const k = (trust, x = rl(), tag = '2028-02-28') => { s.trust = trust; const w = P.trainerWahl(s, x, tag); return w && w.k; };
  assert.deepEqual([k(50), k(49), k(49, undefined, '2028-03-06')], ['rainbeaver', 'mufflemole', 'torvanta']);
  assert.equal(k(100, rl({ empf: null })), 'mufflemole');
  assert.equal(k(100, rl({ plaetze: [null, vertrag('crustavio'), vertrag('burrowtown')] })), null, 'no small place left');
});

test('the red number counts what the player can answer', () => {
  assert.equal(P.offen({}), 0);
  assert.equal(P.offen(daten({ ich: seite({ angebote: [{}, {}], plaetze: [vertrag('flinqo', { st: 'geschafft', neu: {} }), vertrag('nappalo', { st: 'verfehlt' }), vertrag('hushmoth')] }) })), 3);
});
