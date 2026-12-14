'use strict';
// The rules of the Ultimate League: divisions, draws, schedule, dates, results of the others.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const L = require('../addon/liga.js')(R);
const { laufend } = require('./laufend.js');

const club = (id, s) => ({ id, s, p: [1, 2, 3].map((i) => ({ id: id * 10 + i, s })) });
const clubs = (n) => Array.from({ length: n }, (_, i) => club(i + 1, 95 - i * 0.2));
const z = (...x) => R.wuerfel('test', ...x);
const gleich = (a, b) => assert.deepEqual([...a].sort((x, y) => x - y), [...b].sort((x, y) => x - y));

// ---- Divisions ----
test('all clubs into divisions of 32, a small rest shares with the last one', () => {
  const groessen = (n) => L.einteilen(clubs(n)).map((d) => d.length);
  assert.deepEqual(groessen(172), [32, 32, 32, 32, 22, 22]);
  assert.deepEqual([groessen(33), groessen(47), groessen(48), groessen(32), groessen(0)], [[17, 16], [24, 23], [32, 16], [32], [0]]);
  assert.deepEqual(groessen(176), [32, 32, 32, 32, 32, 16]);
  assert.deepEqual(groessen(20), [20]);
  assert.deepEqual(L.einteilen(clubs(64))[1][0], 33, 'by strength');
  const s = laufend();
  assert.deepEqual(L.welt(s).map((c) => c.id), [12, 13, 14, 15, 10, 11], 'only clubs with three players');
  assert.deepEqual(L.welt(s)[0], { id: 12, s: 85, p: [{ id: 1, s: 90 }, { id: 6, s: 85 }, { id: 5, s: 80 }] });
});

test('up, down, and clubs that come and go', () => {
  const alle = clubs(80), alt = [{ c: alle.slice(0, 32).map((c) => c.id), hoch: [1, 2, 3, 4], runter: [29, 30, 31, 32] }, { c: alle.slice(32).map((c) => c.id), hoch: [33, 34, 35, 36], runter: [77, 78, 79, 80] }];
  const [a, b] = L.neuEinteilen(alt, alle);
  assert.deepEqual([a.length, b.length], [32, 32], 'and a third one of 16');
  for (const id of [33, 34, 35, 36, 1]) assert.ok(a.includes(id));
  for (const id of [29, 30, 31, 32, 80]) assert.ok(!a.includes(id));
  gleich(L.neuEinteilen(alt, alle).flat(), alle.map((c) => c.id));
  const neu = [...alle.filter((c) => ![5, 6].includes(c.id)), club(200, 99), club(201, 60)], d = L.neuEinteilen(alt, neu);
  gleich(d.flat(), neu.map((c) => c.id));
  assert.ok(d[0].includes(200) && d[0].includes(201), 'the new clubs take the free places');
  const weniger = alle.filter((c) => c.id > 10), e = L.neuEinteilen(alt, weniger);
  assert.equal(e[0].length, 32);
  gleich(e.flat(), weniger.map((c) => c.id));
  gleich(L.neuEinteilen(alt, alle.slice(0, 40)).flat(), alle.slice(0, 40).map((c) => c.id));
});

test('two smaller divisions at the end keep their size and their order over many leagues', () => {
  const alle = clubs(172), z0 = z('auf und ab');
  let div = L.einteilen(alle);
  for (let i = 0; i < 20; i++) {
    const vier = (c) => c.slice().sort(() => z0() - 0.5).slice(0, 8);
    const alt = div.map((c) => { const x = vier(c); return { c, hoch: x.slice(0, 4), runter: x.slice(4) }; }), neu = L.neuEinteilen(alt, alle);
    assert.deepEqual(neu.map((c) => c.length), [32, 32, 32, 32, 22, 22]);
    gleich(neu.flat(), alle.map((c) => c.id));
    for (let k = 0; k < 5; k++) { for (const id of alt[k].runter) assert.ok(neu[k + 1].includes(id)); for (const id of alt[k + 1].hoch) assert.ok(neu[k].includes(id)); }
    div = neu;
  }
});

// ---- Draws ----
test('first draw: one club of every pot in every group, and always the same', () => {
  const alle = clubs(32), { g, folge } = L.gruppenLosen(alle, z('los'));
  assert.deepEqual(g.map((x) => x.length), [8, 8, 8, 8]);
  for (let t = 0; t < 8; t++) gleich(g.map((x) => x[t]), [1, 2, 3, 4].map((i) => t * 4 + i));
  assert.deepEqual(folge.map(([id, i]) => g[i].includes(id)), Array(32).fill(true));
  assert.deepEqual(L.gruppenLosen(alle, z('los')), { g, folge });
  assert.notDeepEqual(L.gruppenLosen(alle, z('anders')).g, g);
  assert.deepEqual(L.gruppenLosen(clubs(22), z('klein')).g.map((x) => x.length).sort(), [5, 5, 6, 6]);
});

test('second draw: never two clubs of the same group, one winner in every quarter', () => {
  const plaetze = [0, 1, 2, 3].map((g) => [1, 2, 3, 4].map((p) => g * 10 + p)), gruppe = (id) => Math.floor(id / 10), platz = (id) => id % 10;
  for (let i = 0; i < 500; i++) {
    const paare = L.baumLosen(plaetze, z('baum', i));
    assert.equal(new Set(paare.flat()).size, 16);
    for (const [a, b] of paare) { assert.notEqual(gruppe(a), gruppe(b)); assert.equal(platz(a) + platz(b), 5); }
    for (let v = 0; v < 8; v += 2) assert.deepEqual([platz(paare[v][0]), platz(paare[v + 1][0])], [1, 2]);
  }
});

test('the schedule: everybody against everybody, nobody twice on a day', () => {
  for (const n of [4, 5, 6, 7, 8]) {
    const plan = L.spielplan(n), paare = {};
    for (const tag of plan) { assert.equal(new Set(tag.flat()).size, tag.length * 2); for (const [a, b] of tag) { paare[[a, b].sort((x, y) => x - y)] = (paare[[a, b].sort((x, y) => x - y)] || 0) + 1; } }
    assert.equal(Object.keys(paare).length, (n * (n - 1)) / 2);
    assert.deepEqual(new Set(Object.values(paare)), new Set([n === 4 ? 2 : 1]));
    assert.ok(plan.length <= L.SPIELTAGE);
    if (n === 8) assert.equal(plan.length, 7);
  }
});

// ---- Dates ----
test('two leagues a season: one before Christmas, one from January on, none near a tournament', () => {
  const basis = R.turniere(laufend()), turnier = (art, von, bis) => ({ art, name: art, von, bis });
  const kalender = {
    normal: basis,
    // Like in the hub: after a World Cup the season only begins in the middle of October.
    cup: [...basis, turnier('cup', '2027-10-10', '2027-10-17'), turnier('open', '2027-11-17', '2027-11-19')],
    voll: [turnier('open', '2027-11-13', '2027-11-15'), turnier('open', '2028-01-15', '2028-01-17'), turnier('open', '2028-01-29', '2028-01-31'), turnier('major', '2028-02-18', '2028-02-22'), turnier('open', '2028-03-25', '2028-03-27'), turnier('worlds', '2028-09-13', '2028-09-18')],
  };
  for (const [name, turniere] of Object.entries(kalender)) {
    for (const [teil, von, bis] of [['fall', '2027-10-01', '2027-12-19'], ['spring', '2028-01-02', '2028-04-15']]) {
      const t = L.termine(turniere, teil), reihe = [t.los1, ...t.tage, t.los2, ...t.ko], tage = [...t.tage, ...t.ko], wo = `${name} ${teil} ${reihe}`;
      assert.deepEqual([t.tage.length, t.ko.length, new Set(reihe).size], [7, 4, 13], wo);
      assert.deepEqual(reihe, reihe.slice().sort(), wo);
      assert.ok(reihe[0] >= von && reihe.at(-1) <= bis, wo);
      for (const d of tage) for (const x of turniere) assert.ok(d < R.plusTage(x.von, -2) || d > R.plusTage(x.bis, 1), `${wo}: ${d} ${x.name}`);
      for (let i = 1; i < tage.length; i++) assert.ok(R.tageBis(tage[i - 1], tage[i]) >= 3, wo);
    }
  }
  assert.ok(L.termine(kalender.cup, 'fall').los1 >= '2027-10-17', 'not before the season of the hub');
  assert.deepEqual(['2027-10-01', '2027-12-31', '2028-01-01', '2028-09-20'].map((d) => L.teilAm(basis, d)), ['fall', 'fall', 'spring', 'spring']);
});

test('no league without the Worlds or with too few free days', () => {
  const alle = R.turniere(laufend()), voll = (von, bis) => [...alle, { art: 'open', name: 'lang', von, bis }];
  for (const teil of ['fall', 'spring']) {
    assert.equal(L.termine(alle.filter((x) => x.art !== 'worlds'), teil), null);
    assert.equal(L.termine([], teil), null);
  }
  assert.equal(L.termine(voll('2027-10-20', '2027-12-05'), 'fall'), null);
  assert.equal(L.termine(voll('2028-01-20', '2028-08-01'), 'spring'), null);
  assert.equal(L.teilAm([], '2028-03-01'), 'fall');
});

// ---- Matches of the others ----
test('the better club wins more often, and the numbers of the players fit the result', () => {
  for (const [d, von, bis] of [[4, 0.7, 0.82], [8, 0.82, 0.93], [12, 0.89, 0.98]]) {
    let siege = 0;
    const zufall = z('serie', d);
    for (let i = 0; i < 2000; i++) {
      const e = L.partie(club(1, 80 + d), club(2, 80), zufall), t = (id) => [1, 2, 3].reduce((n, k) => n + e.z[id * 10 + k][1], 0);
      if (e.sa > e.sb) siege++;
      assert.equal(Math.max(e.sa, e.sb), 3);
      assert.deepEqual([t(1), t(2)], [e.ta, e.tb]);
      assert.ok(e.z[11][0] === e.sa + e.sb);
      assert.equal(Math.floor(e.mvp / 10), e.sa > e.sb ? 1 : 2);
    }
    assert.ok(siege / 2000 > von && siege / 2000 < bis, `${d}: ${siege / 2000}`);
    const c = L.serienchance(d);
    assert.ok(Math.abs(c - siege / 2000) < 0.06, `${d}: ${c}`);
  }
  assert.equal(L.partie(club(1, 80), { id: 2, s: 50, p: [] }, z('leer'), 4).sa > 0, true, 'a club without players does not break anything');
  assert.deepEqual(L.partie(club(1, 80), club(2, 80), z('x')), L.partie(club(1, 80), club(2, 80), z('x')));
});

test('points: three for a clear win, two and one for 3:2', () => {
  const tab = { 1: L.neueZeile(), 2: L.neueZeile(), 3: L.neueZeile() }, e = (a, b, sa, sb, ta = 5, tb = 3) => L.eintragen(tab, { a, b, sa, sb, ta, tb });
  e(1, 2, 3, 0); e(2, 1, 1, 3); e(1, 3, 2, 3, 4, 6);
  assert.deepEqual(tab[1], [3, 2, 1, 7, 4, -2, [1, 1, 0]]);
  assert.deepEqual(tab[3], [1, 1, 0, 2, 1, 2, [1]]);
  assert.deepEqual(L.ordnen([1, 2, 3], tab), [1, 3, 2]);
  assert.deepEqual(L.beste({ 5: [10, 8], 6: [9, 8], 7: [1, 9], 8: [1, 0] }, 1), [7, 6, 5]);
});

test('titles and prize money by division', () => {
  assert.equal(L.titelText('meister', 0, 2028, 'spring'), 'ULTIMATE LEAGUE SPRING 2028 CHAMPION');
  assert.equal(L.titelText('paraden', 2, 2028, 'fall'), 'DIVISION 3 FALL 2028 GOLDEN GLOVE');
  assert.equal(L.titelText('mvp', 0, 2028), 'ULTIMATE LEAGUE 2028 MVP', 'from before there were two');
  assert.deepEqual([L.praemie('meister', 0), L.praemie('finalist', 1), L.praemie('mvp', 4), L.praemie('mvp', 6)], [15000, 4000, 200, 100]);
});
