'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../addon/wiki.js');
const { karriere, archiv, turnier, playoffs, KURZ, ICH, rlhu } = require('./wiki-stand.js');

const index = (aendern = () => {}) => { const c = karriere(), a = archiv(); aendern(c, a); return W.sammle(c, [W.saison(a)]); };

// ---- The index ----
test('matches are in order, only played ones of real competitions, with the sum of all games per player', () => {
  const ix = index();
  assert.deepEqual([...ix.partien.keys()], [1, 2, 3, 4, 5, 7, 6], 'no scrims, no kickoff mode, nothing that is still to be played');
  const p = ix.partien.get(2);
  assert.deepEqual([p.heim, p.gast, p.hs, p.gs, p.bo, p.tag, p.turnier, p.mvp], [11, 10, 0, 2, 3, '2026-11-16', '1-100', 1]);
  assert.deepEqual(p.spiele, [[2, 4, false], [1, 2, true]]);
  assert.deepEqual(p.zeilen.find((z) => z.id === ICH), { id: ICH, seite: 1, tore: 5, vorlagen: 2, paraden: 0, schuesse: 9, punkte: 500 });
});

test('every tournament appears once, with its season and region', () => {
  const ix = index();
  assert.deepEqual([...ix.turniere.values()].map((t) => [t.key, t.voll, t.jahr]), [
    ['1-100', 'Open 1 EU', '2026'], ['1-103', 'Boston Major', '2027'], ['1-d110', 'RLCS 1v1 Open EU', '2027'], ['1-r120', 'Open 1 SAM', '2026'],
    ['2-200', 'Open 1 SAM', '2027'], ['2-201', 'Lyon Major', '2028'], ['2-202', 'Open 2 SAM', '2028'], ['2-d210', 'RLCS 1v1 Open SAM', '2028'], ['2-d211', 'RLCS 1v1 Open EU', '2027'], ['2-r220', 'Open 1 EU', '2027'],
  ]);
  assert.deepEqual(ix.turniere.get('1-100').plaetze[0], { seite: 10, platz: 1, punkte: 10, preis: 2000 });
  // After a move both lists can hold the same tournament. A region that was skipped was never played.
  const doppelt = index((c) => { c.events[0].regionId = 'eu'; c.regionEvents.sam.push({ ...c.regionEvents.eu[0], id: 221, skipped: true }); });
  assert.deepEqual([...doppelt.turniere.values()].filter((t) => t.saison === 2 && t.name === 'Open 1').map((t) => t.key), ['2-200']);
});

test('the running season wins, and the archive adds what is gone', () => {
  const ix = index();
  assert.equal(ix.clubs.get(11).name, 'Biber');
  assert.equal(ix.clubs.get(14).name, 'Eber');
  assert.equal(ix.spieler.get(7).name, 'Weg');
  assert.equal(ix.spieler.get(7).club, undefined, 'nobody knows where he is now');
  assert.equal(ix.spieler.get(3).club, null, 'without a club');
  assert.deepEqual([ix.spieler.get(1).werte[1].games, ix.spieler.get(1).werte[2].games, ix.spieler.get(1).alter], [1, 5, 21]);
  assert.deepEqual(ix.clubs.get(12).kader, [1, 6]);
  assert.deepEqual(ix.clubs.get(14).kader, []);
});

test('sides of 1v1 and nations never become clubs', () => {
  const ix = index();
  assert.deepEqual([...ix.clubs.keys()].sort(), [10, 11, 12, 13, 14]);
  assert.deepEqual(ix.seiten.get(95001), { name: 'Zoé', spieler: [2] });
  const wm = ix.partien.get(7);
  assert.deepEqual([wm.turnier, wm.pokal, wm.heim], [null, 'World Cup 2027', 'n90000']);
  assert.deepEqual(ix.seiten.get('n90000'), { name: 'France', nation: 'France', spieler: [] });
  const ohne = ix.turniere.get('2-d211').plaetze[0];
  assert.deepEqual(ix.seiten.get(ohne.seite), { name: 'Zoé', spieler: [2] }, 'the hub gives these sides no id');
});

test('works without an archive and on the first day of a career', () => {
  const c = karriere();
  assert.equal(W.sammle(c).turniere.has('1-100'), false);
  const leer = W.sammle({ season: 1, currentDate: '2026-10-01', userPlayerId: 1, players: [{ id: 1, name: 'Ich', teamId: -1 }], teams: [], fixtures: [], events: [] });
  assert.deepEqual([leer.spieler.size, leer.partien.size, leer.turniere.size], [1, 0, 0]);
});

test('without a region of its own a career is at home where its club is', () => {
  const ix = index((c, a) => { delete c.userRegion; delete a.userRegion; c.userTeamId = 11; });
  assert.deepEqual([ix.region, ix.turniere.get('2-200').voll, ix.turniere.get('1-100').region], ['eu', 'Open 1 EU', 'eu']);
  const ohne = index((c) => { delete c.userRegion; delete c.userTeamId; });
  assert.deepEqual([ohne.region, ohne.turniere.get('2-200').region], [null, null]);
});

test('a region that does not exist any more is left out', () => {
  const ix = index((c) => { c.regions = c.regions.slice(0, 1); });
  assert.deepEqual([ix.clubs.get(12).region, ix.turniere.get('2-200').region, ix.turniere.get('2-200').voll], [null, null, 'Open 1']);
});

test('reads only', () => {
  const c = karriere(), a = archiv(), vorher = JSON.stringify([c, a]);
  W.sammle(c, [W.saison(a)]);
  assert.equal(JSON.stringify([c, a]), vorher);
});

// ---- What follows from it ----
test('stations: dates only where the save has them, and the signing only if it fits', () => {
  const ix = index();
  assert.deepEqual(W.stationen(ix, 1), [
    { club: 10, saison: 1, von: '2026-11-14', bis: '2027-02-22', jetzt: false },
    { club: 12, saison: 1, von: '2027-10-12', bis: null, jetzt: true },
  ]);
  assert.deepEqual(W.stationen(ix, 4), [{ club: 10, saison: 1, von: null, bis: null, jetzt: false }, { club: 13, saison: 2, von: '2027-11-15', bis: null, jetzt: true }]);
  assert.deepEqual(W.stationen(ix, 3).map((z) => [z.club, z.jetzt]), [[10, false], [11, false]], 'retired');
  // Signed again later, and nobody saw where he was in between
  const zurueck = index((c) => { c.players[0].signedDate = '2028-01-01'; });
  assert.equal(W.stationen(zurueck, 1).at(-1).von, null);
});

test('transfers: who, from where, to where. A date only for a signing the save knows', () => {
  const l = W.wechsel(index());
  assert.deepEqual(l, [
    { spieler: 2, von: 11, zu: 10, tag: '2027-10-25', saison: 2 },
    { spieler: 5, von: null, zu: 13, tag: '2027-10-20', saison: 2 },
    { spieler: 4, von: 10, zu: 13, tag: null, saison: 2 },
    { spieler: 1, von: 10, zu: 12, tag: '2027-10-12', saison: 1 },
    { spieler: 3, von: 10, zu: 11, tag: null, saison: 1 },
    { spieler: 7, von: 11, zu: 14, tag: null, saison: 1 },
  ]);
  // Signed in the first season, and nobody knows where he was before
  const [erster] = W.wechsel(W.sammle({ ...karriere(), season: 1 })).filter((w) => w.spieler === 5);
  assert.deepEqual([erster.von, erster.tag], [undefined, '2027-10-20']);
});

test('results of a player only from tournaments he played in, of a club from all of them', () => {
  const ix = index(), kurz = (l) => l.map((r) => [r.turnier.key, r.seite, r.eintrag.platz]);
  assert.deepEqual(kurz(W.spielerErgebnisse(ix, 1)), [['2-200', 12, 1], ['1-d110', 95000, 1], ['1-103', 10, 2], ['1-100', 10, 1]]);
  assert.deepEqual(kurz(W.spielerErgebnisse(ix, 2)), [['2-d211', '2-d211:1', 1], ['1-d110', 95001, 2], ['1-100', 11, 2]]);
  assert.deepEqual(kurz(W.clubErgebnisse(ix, 12)), [['2-200', 12, 1], ['1-103', 12, 1], ['1-r120', 12, 1]]);
  assert.deepEqual(kurz(W.groesste(W.spielerErgebnisse(ix, 1), 2)), [['2-200', 12, 1], ['1-103', 10, 2]], 'the best ones in the order of their date');
  assert.equal(W.letzte(ix, W.clubErgebnisse(ix, 10).find((r) => r.turnier.key === '1-100')).id, 2);
});

test('tier and place: with 16 clubs whoever goes out in the same round shares the place', () => {
  const t = (art, n) => ({ art, plaetze: Array(n).fill(0) });
  assert.deepEqual(['worlds', 'major', 'open', 'lcq', 'finals', 'duell'].map((art) => W.stufe({ art })), ['S', 'S', 'A', 'A', 'A', 'B']);
  assert.deepEqual([1, 2, 3, 4, 5, 8, 9, 16].map((platz) => W.platz(t('open', 16), { platz }).join('-')), ['1-1', '2-2', '3-4', '3-4', '5-6', '7-8', '9-12', '13-16']);
  assert.deepEqual(W.platz(t('finals', 4), { platz: 3 }), [3, 3]);
});

test('winner and runner-up: from the final, otherwise from the places', () => {
  const ix = index(), t = (key) => ix.turniere.get(key);
  assert.deepEqual([W.sieger(t('1-100')), W.zweiter(t('1-100'))], [10, 11]);
  assert.deepEqual([W.sieger(t('1-r120')), W.zweiter(t('1-r120'))], [12, 13]);
  assert.deepEqual([W.sieger(t('2-201')), W.zweiter(t('2-201'))], [null, null], 'the final is still to come');
  assert.equal(W.topf(t('1-100')), 3000);
});

// One group of eight as the hub plays it: two wins and a club is through, two defeats and it is out
const GRUPPE = { open1: [1, 8, 1], open2: [4, 5, 5], open3: [2, 7, 2], open4: [3, 6, 3], win1: [1, 5, 1], win2: [2, 3, 3], elim1: [8, 4, 4], elim2: [7, 6, 6], dec1: [5, 6, 5], dec2: [2, 4, null] };
test('a group: wins first, only decided matches count', () => {
  const t = { slots: Object.entries(GRUPPE).map(([id, [a, b, sieger]]) => ({ id: `A-${id}`, a, b, sieger })), gruppen: [{ name: 'A', seiten: [1, 2, 3, 4, 5, 6, 7, 8] }] };
  const [g] = W.gruppen(t);
  assert.deepEqual(g.tabelle.map((z) => [z.seite, z.siege, z.niederlagen]), [[1, 2, 0], [3, 2, 0], [5, 2, 1], [2, 1, 1], [4, 1, 1], [6, 1, 2], [7, 0, 2], [8, 0, 2]]);
  assert.deepEqual(g.runden.map((r) => [r.art, r.slots.length]), [['open', 4], ['win', 2], ['elim', 2], ['dec', 1]]);
});

const baumAus = (spiele, von) => W.baum({ slots: W.saison({ season: 1, events: [turnier(7, 'major', 'X', '2027-01-01', '2027-01-02', 'playoffs', [], { slots: playoffs(7, spiele, von) })] }).turniere[0].slots });
const ids = (b) => b.haelften.map((h) => [h.halb, h.oben, h.viertel, h.unten].map((s) => s && s.id.slice(2)));
test('the tree: both halves with the matches that lead to their semifinal', () => {
  const b = baumAus({ ubr1a: [1, 4, 1], ubr1b: [2, 3, 2], lbr1a: [5, 8, 8], lbr1b: [6, 7, 6], qfa: [8, 4, 4], qfb: [3, 6, 3], sfa: [2, 4, 4], sfb: [3, 1, 3], final: [3, 4, 4] });
  assert.deepEqual(ids(b), [['sfb', 'ubr1a', 'qfb', 'lbr1b'], ['sfa', 'ubr1b', 'qfa', 'lbr1a']]);
  assert.deepEqual([b.finale.a, b.finale.b, b.finale.sieger], [3, 4, 4]);
});
test('the tree: not finished, only semifinals, only a final, not drawn yet', () => {
  const offen = [null, null, null];
  const b = baumAus({ ubr1a: [1, 4, 1], ubr1b: [2, 3, null], lbr1a: [5, 8, null], lbr1b: [6, 7, null], qfa: [null, 4, null], qfb: offen, sfa: offen, sfb: [null, 1, null], final: offen });
  assert.deepEqual(ids(b), [['sfb', 'ubr1a', 'qfb', 'lbr1b'], ['sfa', 'ubr1b', 'qfa', 'lbr1a']]);
  assert.deepEqual([b.haelften[0].halb.a, b.haelften[0].halb.b, b.finale.a], [null, 1, null]);
  const kurz = baumAus({ sf1: [1, 4, 1], sf2: [2, 3, 3], final: [1, 3, 3] }, KURZ);
  assert.deepEqual(ids(kurz), [['sf1', undefined, undefined, undefined], ['sf2', undefined, undefined, undefined]]);
  assert.deepEqual(baumAus({ final: [1, 2, 1] }, {}).haelften, []);
  assert.equal(baumAus({ sf1: offen, sf2: offen, final: offen }, KURZ), null);
  assert.equal(W.baum({ slots: [] }), null);
});

test('line-ups only from stored matches', () => {
  const ix = index();
  assert.deepEqual(W.aufstellung(ix, '1-100', 11), [2, 7]);
  assert.deepEqual(W.aufstellung(ix, '1-r120', 12), []);
});

test('the sum over several matches, best scorer first', () => {
  const ix = index(), l = W.summe(ix.vonTurnier.get('1-100'));
  assert.deepEqual(l[0], { id: 1, spiele: 3, tore: 9, vorlagen: 3, paraden: 0, schuesse: 15 });
  assert.deepEqual(W.summe(ix.vonTurnier.get('1-100'), 11).map((x) => x.id), [2, 7], 'of one side');
});

test('records, and none without matches', () => {
  const r = W.rekorde(index());
  for (const k of ['tore', 'paraden']) assert.ok(!r[k].partie.turnier || index().turniere.get(r[k].partie.turnier).modus === 3, `${k} only from 3v3`);
  assert.deepEqual([r.sieg.stand, r.sieg.partie.id], [[4, 1], 6], 'only 3v3, 9:3 in 1v1 does not count');
  assert.deepEqual(W.rekorde(W.sammle({ season: 1, events: [] })), { tore: null, paraden: null, sieg: null });
});

test('two players against each other, and the most frequent opponents', () => {
  const ix = index();
  const d = W.duell(ix, 1, 2);
  assert.deepEqual([d.partien.map((p) => p.id), d.siege, d.niederlagen], [[6, 4, 2, 1], 4, 0]);
  assert.deepEqual([W.duell(ix, 2, 1).siege, W.duell(ix, 1, 8)], [0, null]);
  assert.deepEqual(W.gegner(ix, 1).map((g) => [g.id, g.siege, g.niederlagen]), [[2, 4, 0], [7, 2, 0], [6, 0, 1], [4, 1, 0]]);
});

test('former players: whoever was there and is not any more', () => {
  const ix = index();
  assert.deepEqual([W.frueher(ix, 10), W.frueher(ix, 12)], [[1, 4, 3], []]);
});

test('the Ultimate League: groups in order, the tree with its matches, results only of my own group', () => {
  const ids = Array.from({ length: 16 }, (_, i) => 10 + i), mit = (o) => index((c) => { c.rlhu = rlhu(ids, o); }), ix = mit(), { liga } = ix;
  assert.deepEqual(liga.div[0].gruppen.map((g) => g.name), ['A', 'B', 'C', 'D']);
  for (const g of liga.div[0].gruppen) g.tabelle.reduce((a, b) => { assert.ok(a.punkte >= b.punkte); return b; });
  assert.deepEqual(liga.div[0].baum.map((r) => r.length), [8, 4, 2, 1]);
  assert.equal(liga.partien.length, 6 * 2 + 15);
  for (const p of liga.partien) assert.equal(ix.partien.get(p.id), p);
  assert.ok(liga.div[0].baum.flat().every((m) => ix.partien.has(m.partie)));
  assert.equal(W.ligaVon(ix, 10).div, 0);
  assert.equal(W.ligaVon(ix, 99), null);
  const laeuft = mit({ fertig: false });
  assert.equal(laeuft.liga.div[0].baum, null);
  assert.equal(laeuft.liga.partien.length, 6);
  assert.equal(index().liga, null);
  assert.equal(index((c) => { c.rlhu = { liga: { termine: null, div: [] } }; }).liga, null);
  assert.deepEqual(W.suche(ix, 'ultimate').map((x) => [x.typ, x.id]), [['liga', 0]]);
});

test('the rating in the Mans: only modes that were played, the same rating goes by the id', () => {
  const c = { rlhu: rlhu([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]) };
  assert.deepEqual(W.mans(c, 1), [{ modus: '2 Mans', r: 1200, platz: 2 }, { modus: '6 Mans', r: 1100, platz: 1 }]);
  assert.deepEqual(W.mans(c, 2).map((m) => m.platz), [1, 1, 2]);
  assert.equal(W.mans(c, 5), null);
  assert.equal(W.mans({}, 1), null);
});

test('the ranking only has clubs with points, the same points share a place', () => {
  assert.deepEqual(W.rangliste(index()).map((x) => [x.club.id, x.platz]), [[12, 1], [10, 2], [13, 2]]);
});

test('running, coming up and played tournaments, and matches on this day', () => {
  const ix = index(), key = (l) => l.map((t) => t.key);
  assert.deepEqual(key(W.laufende(ix)), ['2-201']);
  assert.deepEqual(key(W.kommende(ix)), ['2-202', '2-d210'], 'my region and the world');
  assert.deepEqual(key(W.kommende(ix, 'eu')), []);
  assert.deepEqual(key(W.gespielte(ix)), ['2-d211', '2-200', '2-r220', '1-d110', '1-103', '1-100', '1-r120']);
  assert.deepEqual(W.anDiesemTag(ix).map((p) => p.id), [3]);
});

test('search: ignores case and accents, names that start with it come first, then the strongest', () => {
  const ix = index((c) => { c.players.push({ id: 20, name: 'Bozoe', teamId: -1, rating: 99 }); });
  const suche = (text) => W.suche(ix, text).map((x) => `${x.typ}:${x.id}`);
  assert.deepEqual(suche('  ZOE '), ['spieler:2', 'spieler:20']);
  assert.deepEqual(suche('cham'), ['club:12']);
  assert.deepEqual(suche('open 1 sam 2027'), ['turnier:2-200']);
  assert.deepEqual([suche(''), suche('xyz')], [[], []]);
});
