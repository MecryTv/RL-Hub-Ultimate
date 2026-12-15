'use strict';
// Rules of the video channel and the own staff.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const { LEUTE } = require('../addon/leute.js');
const K = require('../addon/kanal.js')(R, LEUTE);
const { laufend, ICH, MEIN } = require('./laufend.js');

const HEUTE = '2028-02-23';
const ich = (s) => s.players.find((p) => p.id === ICH);
const mit = (follower, mehr = {}) => { const s = laufend(); ich(s).followers = follower; return Object.assign(s, mehr); };
const alle = (n) => ({ cutter: n, thumb: n, social: n, analyst: n });
const daten = (leute = alle(1), abos = 0) => ({ rivalen: {}, extra: {}, zoff: {}, rivalenListe: [30], kanal: { abos }, team: { leute, ton: 'respekt', ziel: { event: null, clubs: [] }, pause: false } });
const stoff = (mehr) => ({ art: 'rlcs', name: 'Lyon Major', runde: 'group', gegner: 'Adler', clubId: 10, mein: MEIN, wir: 7, sie: 2, t: 5, v: 1, p: 1, s: 5, modus: 3, punkte: 85, tag: '2028-02-21', ...mehr });
const runden = (x) => Object.values(x);

// ---- People ----
test('there are three people for each of the four jobs, and no name twice', () => {
  assert.deepEqual(K.ROLLEN, ['cutter', 'thumb', 'social', 'analyst']);
  assert.ok(K.ROLLEN.every((r) => LEUTE[r].length === 3));
  const namen = K.ROLLEN.flatMap((r) => LEUTE[r].flatMap((p) => p.n.split(' ')));
  assert.equal(new Set(namen).size, 24);
});

test('a better person costs more and does more', () => {
  for (const r of K.ROLLEN) {
    for (const i of [1, 2]) {
      const a = LEUTE[r][i - 1], b = LEUTE[r][i];
      for (const k of Object.keys(b).filter((x) => typeof b[x] === 'number')) assert.ok(k === 'tage' ? b[k] < a[k] : b[k] > a[k], `${b.n} ${k}`);
    }
  }
});

test('level 2 starts at 25,000 followers, level 3 at 150,000', () => {
  const frei = (n) => [0, 1, 2].map((i) => K.frei(mit(n), i));
  assert.deepEqual([24999, 25000, 149999, 150000].map(frei), [[true, false, false], [true, true, false], [true, true, false], [true, true, true]]);
});

test('beginners ask for less in a young career', () => {
  const lohn = (n) => K.ROLLEN.map((r) => K.lohn(mit(n), r, 0));
  assert.deepEqual(lohn(1400), [150, 100, 200, 200]);
  assert.deepEqual(lohn(40000), [400, 200, 450, 450]);
  assert.deepEqual([lohn(100000), lohn(900000)], [[600, 300, 700, 700], [600, 300, 700, 700]]);
  assert.equal(K.lohn(mit(1400), 'cutter', 1), 2000, 'the others never do');
});

test('hiring costs the rest of the month in full tens, at least half a month', () => {
  const s = mit(300000);
  assert.deepEqual(['2028-03-01', '2028-03-11', '2028-02-22', '2028-03-31'].map((tag) => K.restlohn(s, 'cutter', 1, tag)), [2000, 1360, 1000, 1000]);
  assert.equal(K.restlohn(s, 'cutter', 2, '2028-04-11'), 3000, 'no ten too many because of a rounding error');
});

test('wages of everybody who is hired', () => {
  const s = mit(300000);
  assert.deepEqual([alle(0), alle(1), alle(2), alle(null), { ...alle(null), thumb: 1 }].map((l) => K.gehaelter(s, daten(l))), [2300, 8200, 17000, 0, 1200]);
});

test('without the real economy wages and video money are 30 times as much', () => {
  const echt = mit(338256), klassisch = mit(338256, { economy: 'classic' });
  assert.equal(K.lohn(klassisch, 'thumb', 1), 36000);
  assert.equal(K.restlohn(klassisch, 'thumb', 1, '2028-03-01'), 36000);
  const [a, b] = [echt, klassisch].map((s) => K.aussicht(s, daten(), stoff(), 'ehrlich'));
  assert.ok(Math.abs(b.geld - 30 * a.geld) <= 15);
  assert.deepEqual([b.auf, b.abo, b.fol], [a.auf, a.abo, a.fol]);
});

// ---- Points ----
test('the points of a game', () => {
  const n = (x) => K.punkte({ t: 0, v: 0, p: 0, modus: 3, runde: 'group', sieg: true, verl: false, ...x });
  assert.equal(n({ t: 5, v: 1, p: 1 }), 85);
  assert.equal(n({ t: 5, p: 3, runde: 'semi' }), 95);
  assert.equal(n({ t: 12, modus: 1, runde: 'final' }), 82);
  assert.equal(n({ t: 6, v: 2, p: 2 }), 100);
  assert.deepEqual([n({ sieg: false }), n({ verl: true }), n({ t: 2, modus: 2 })], [20, 35, 37]);
});

test('the points never go above 100', () => assert.equal(K.punkte({ t: 12, v: 4, p: 4, modus: 3, runde: 'final', sieg: true, verl: true }), 100));

// ---- The numbers of a video ----
test('the three pictures differ as promised', () => {
  const s = mit(338256), x = ['reiss', 'ehrlich', 'rival'].map((art) => K.aussicht(s, daten(), stoff(), art));
  assert.deepEqual(x.map((a) => a.auf), [79816, 61397, 70607]);
  assert.deepEqual(x.map((a) => a.abo), [2394, 4298, 3530]);
  assert.deepEqual(x.map((a) => a.fol), [1596, 1228, 1412]);
});

test('the share of the editor is taken off', () => assert.equal(K.aussicht(mit(338256), daten(), stoff(), 'ehrlich').geld, 2088));

test('more subscribers bring more views and fewer new subscribers per view', () => {
  const x = K.aussicht(mit(338256), daten(alle(1), 100000), stoff(), 'ehrlich');
  assert.deepEqual([x.auf, x.abo], [89808, 3772]);
});

test('a young career gets small numbers', () => {
  const x = K.aussicht(mit(1400), daten({ ...alle(null), cutter: 0 }), stoff({ punkte: 75 }), 'ehrlich');
  assert.deepEqual([x.auf, x.abo, x.fol], [2022, 142, 40]);
});

test('new followers of one video are limited to 2 percent plus 300', () => {
  const s = mit(1000), x = K.aussicht(s, daten(alle(2), 900000), stoff({ punkte: 100 }), 'reiss');
  assert.ok(x.auf * 0.02 > 320);
  assert.equal(x.fol, 320);
});

test('about 6 of 100 videos go viral and luck stays between 0.75 and 1.25', () => {
  const s = mit(338256), soll = K.aussicht(s, daten(), stoff(), 'ehrlich').auf;
  const videos = Array.from({ length: 2000 }, (_, i) => K.video(s, daten(), i + 1, stoff(), 'ehrlich', HEUTE));
  const viral = videos.filter((v) => v.viral).length;
  assert.ok(viral > 90 && viral < 150, String(viral));
  const glueck = videos.map((v) => v.ganz.auf / soll / (v.viral ? 2.5 : 1));
  assert.ok(Math.min(...glueck) >= 0.7499 && Math.max(...glueck) <= 1.2501 && Math.min(...glueck) < 0.76 && Math.max(...glueck) > 1.24);
});

test('the same save always gives the same video', () => {
  const s = mit(338256);
  assert.deepEqual(K.video(s, daten(), 7, stoff(), 'reiss', HEUTE), K.video(structuredClone(s), daten(), 7, stoff(), 'reiss', HEUTE));
  assert.notDeepEqual(K.video(s, daten(), 7, stoff(), 'reiss', HEUTE).ganz, K.video(s, daten(), 8, stoff(), 'reiss', HEUTE).ganz);
});

test('a team on a break does not promote', () => {
  const s = mit(338256), pause = daten();
  pause.team.pause = true;
  assert.deepEqual(K.ROLLEN.map((r) => K.person(pause, r)), [null, null, null, null]);
  assert.equal(K.person(daten(), 'thumb').n, 'Yara Zindel');
  // Nobody is there, so neither 25 % from the pictures nor 15 % from the posts.
  assert.equal(K.aussicht(s, pause, stoff(), 'ehrlich').auf, K.aussicht(s, daten({ ...alle(null), cutter: 1 }), stoff(), 'ehrlich').auf);
});

test('the seven days add up to the whole', () => {
  const s = mit(338256);
  for (let id = 1; id < 200; id++) {
    const v = K.video(s, daten(), id, stoff(), 'reiss', HEUTE), tage = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => K.bisher(v, n));
    assert.deepEqual(tage[0], { auf: 0, abo: 0, fol: 0, geld: 0 });
    assert.deepEqual(tage[7], v.ganz);
    for (const n of [1, 2, 3, 4, 5, 6, 7]) assert.ok(runden(tage[n]).every((x, i) => Number.isInteger(x) && x >= runden(tage[n - 1])[i]));
  }
});

// ---- Titles ----
test('the title names the strongest number', () => {
  const schluessel = (mehr, art = 'reiss') => K.titel(stoff({ t: 0, v: 0, p: 0, ...mehr }), art, null)[0];
  assert.match(schluessel({ t: 2 }), /^Two goals/);
  assert.match(schluessel({ t: 3, p: 6 }), /^\{n\} goals/);
  assert.match(schluessel({ t: 1, p: 3 }), /^\{n\} saves/);
  assert.match(schluessel({ t: 1, v: 2 }), /^Two assists/);
  assert.match(schluessel({ t: 1, v: 1, p: 2 }), /against \{name\}/);
  assert.deepEqual(K.titel(stoff(), 'ehrlich', null), ['{n} goals against {name} | {event}', { n: 5, name: 'Adler', event: 'Lyon Major' }]);
});

test('the title with the rival changes when the rival was the opponent', () => {
  const rivale = { id: 30, name: 'A1', clubId: 10 }, titel = (mehr) => K.titel(stoff(mehr), 'rival', rivale);
  const [gegen] = titel(), [sonst, werte] = titel({ gegner: 'Biber', clubId: 11 });
  assert.notEqual(gegen, sonst);
  assert.deepEqual(werte, { name: 'A1' });
  assert.equal(titel({ art: 'show', gegner: 'A2 & A1' })[0], gegen);
  assert.equal(titel({ art: 'show', gegner: 'A2' })[0], sonst, 'somebody else of the same club');
});

// ---- Five years: the channel must not run away ----
// The nine tournaments of a real first season plus showmatches with random points. 60 runs each, the middle one counts.
const TURNIERE = [75, 100, 84, 69, 89, 82, 75, 90, 85];
function jahre({ stufe, follower, dazu, shows, jahre: n }) {
  let s = 7;
  const w = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lauf = (nr) => {
    const state = mit(follower, { startDate: `lauf ${nr}` }), rl = daten(alle(stufe)), jahr = [];
    let id = 1;
    for (let j = 0; j < n; j++) {
      const punkte = [...TURNIERE, ...Array.from({ length: shows }, () => Math.round(35 + w() * 50))], x = { lohn: 0, geld: 0 };
      for (let m = 0, k = 0; m < 12; m++) {
        x.lohn += K.gehaelter(state, rl);
        ich(state).followers += Math.round(dazu + ich(state).followers * K.person(rl, 'social').fol / 100);
        for (; k < Math.round((m + 1) * punkte.length / 12); k++) {
          const { ganz } = K.video(state, rl, id++, stoff({ punkte: punkte[k] }), 'rival', HEUTE);
          rl.kanal.abos += ganz.abo;
          ich(state).followers += ganz.fol;
          x.geld += ganz.geld;
        }
      }
      jahr.push({ ...x, abos: rl.kanal.abos });
    }
    return jahr;
  };
  const alleLaeufe = Array.from({ length: 60 }, (_, i) => lauf(i)), mitte = (liste) => liste.sort((a, b) => a - b)[liste.length >> 1];
  return Array.from({ length: n }, (_, j) => Object.fromEntries(['lohn', 'geld', 'abos'].map((k) => [k, mitte(alleLaeufe.map((l) => l[j][k]))])));
}
const BEKANNT = { follower: 338256, dazu: 13000 };

for (const shows of [8, 12]) {
  test(`five years with the top team stay within bounds, ${shows} showmatches a year`, () => {
    const x = jahre({ ...BEKANNT, stufe: 2, shows, jahre: 5 });
    assert.ok(x[4].geld > 150000 && x[4].geld < 300000, JSON.stringify(x));
    assert.ok(x[0].geld < x[0].lohn, JSON.stringify(x[0]));
  });

  test(`the beginners pay for themselves in an established career, ${shows} showmatches a year`, () => {
    const [x] = jahre({ ...BEKANNT, stufe: 0, shows, jahre: 1 });
    assert.ok(x.geld >= x.lohn, JSON.stringify(x));
  });

  test(`the top of the ranking takes more than two years, ${shows} showmatches a year`, () => {
    const x = jahre({ ...BEKANNT, stufe: 2, shows, jahre: 2 });
    assert.ok(x[1].abos < 284000, JSON.stringify(x));
  });

  test(`a young career does not lose more than $6,000 in its first year with four beginners, ${shows} showmatches a year`, () => {
    const [x] = jahre({ follower: 2000, dazu: 240, stufe: 0, shows, jahre: 1 });
    assert.ok(x.lohn - x.geld <= 6000, JSON.stringify(x));
  });
}

// ---- Real scenes from replays ----
test('a recorded game brings its best scene of mine: the editor prefers it, its title names it, and it gets more views', () => {
  const s = mit(100000);
  const f = { id: 900, date: '2028-02-20', homeId: MEIN, awayId: 10, stage: 'final', bestOf: 3, games: [
    { homeLines: [{ id: ICH, name: 'Ich', goals: 1, assists: 1, saves: 0, shots: 4 }], awayLines: [{ id: 30, name: 'A', goals: 0 }], homeGoals: 2, awayGoals: 0 },
    { homeLines: [{ id: ICH, name: 'Ich', goals: 1, assists: 0, saves: 0, shots: 2 }], awayLines: [{ id: 30, name: 'A', goals: 0 }], homeGoals: 1, awayGoals: 0 },
  ] };
  const ohne = K.stoff(s, [f], { art: 'rlcs', name: 'Lyon Major', modus: 3 });
  assert.equal(ohne.v, 1, 'without recordings the game with goal and assist');
  assert.equal(ohne.szene, undefined);
  s.rlhu = { replays: { spiele: { '900-2': { kurz: { ich: 0, szenen: [{ art: 'tor', t: 40, spieler: 0, luft: true, kmh: 120, wert: 5, bahn: [[1, 2]] }, { art: 'rettung', t: 80, spieler: 1, wert: 9 }] } } } } };
  const mitSzene = K.stoff(s, [f], { art: 'rlcs', name: 'Lyon Major', modus: 3 });
  assert.equal(mitSzene.v, 0, 'the recorded game wins with its scene, a real scene is worth more than an assist');
  assert.deepEqual(mitSzene.szene, { art: 'tor', luft: true, kmh: 120, t: 40, key: '900-2', bahn: [[1, 2]] }, 'only my scenes');
  assert.deepEqual(K.titel(mitSzene, 'ehrlich'), ['I score from the AIR against {name} | {event}', { name: 'Adler', event: 'Lyon Major' }]);
  assert.deepEqual(K.titel(mitSzene, 'reiss')[0], 'From the AIR against {name}?!');
  assert.equal(K.titel(mitSzene, 'rival', { name: 'A', clubId: 10 })[0], '{name} asked for it', 'the rival picture keeps its title');
  const rl = daten();
  assert.ok(K.aussicht(s, rl, { ...stoff(), szene: mitSzene.szene }, 'ehrlich').auf > K.aussicht(s, rl, stoff(), 'ehrlich').auf * 1.25);
});
