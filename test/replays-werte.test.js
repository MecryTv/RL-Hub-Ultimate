'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../addon/replays-werte.js');

const spieler = (name, team, werte = {}) => ({ name, team, bot: name !== 'Ich', ich: name === 'Ich', tore: 0, vorlagen: 0, beruehrungen: 20, demos: 0, kmh: 60, ueberschall: 20, luft: 8, boostMin: 400, zonen: [30, 40, 30], ...werte });
function eintrag({ id = 1, n = 1, date = '2028-02-01', stage = 'group', saison = 2, ich = {}, mit = {}, tore = [], zeilen = null, szenen = [], wertung = 80, stern = false } = {}) {
  const sp = [spieler('Ich', 0, ich), spieler('Mit', 0, mit), spieler('Vatira', 1), spieler('Atow.', 1)];
  return [`${id}-${n}`, {
    kurz: { v: 1, ich: 0, spieler: sp, tore, druck: [], waerme: [], szenen, dauer: 300 },
    fx: { id, date, stage, event: 'Open 4', bestOf: 5, wir: 10, gegner: 20, siege: [3, 1] }, saison, wertung, stern,
    spiel: { tore: [2, 1], replay: 'x.replay', zeilen: zeilen || [{ id: 1, name: 'Ich', wir: true, goals: 1, assists: 1, saves: 2, shots: 4, points: 450 }, { id: 30, name: 'Vatira', wir: false, goals: 1, assists: 0, saves: 3, shots: 2, points: 380 }] },
  }];
}
const rl = (...eintraege) => ({ replays: { schluessel: 'k', spiele: Object.fromEntries(eintraege) } });

test('goal of the month: every goal of a month with its value, the best one is the candidate', () => {
  const r = rl(
    eintrag({ id: 1, date: '2028-02-03', tore: [{ t: 10, team: 0, schuetze: 0, kmh: 90 }, { t: 20, team: 0, schuetze: 0, kmh: 100, luft: true }] }),
    eintrag({ id: 2, date: '2028-02-10', stage: 'final', tore: [{ t: 30, team: 1, schuetze: 2, kmh: 130 }] }),
    eintrag({ id: 3, date: '2028-03-01', tore: [{ t: 5, team: 0, schuetze: 0, kmh: 200, luft: true }] }),
  ).replays;
  assert.deepEqual(W.monatsTore(r, '2028-02').map((x) => [x.key, x.t, x.wert]), [['1-1', 10, 9], ['1-1', 20, 16], ['2-1', 30, 17]]);
  const k = W.kandidat(r, '2028-02');
  assert.deepEqual([k.key, k.t], ['2-1', 30]);
  assert.equal(W.kandidat(r, '2028-04'), null);
});

test('ratings: about 350 points is a 5.9, letters from F to A+', () => {
  assert.equal(W.note(350), 5.9);
  assert.equal(W.note(0), 2);
  assert.equal(W.note(5000), 10);
  assert.deepEqual([9.6, 8.6, 7.6, 6.6, 5.6, 4.6, 3.6, 2].map(W.buchstabe), ['A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F']);
});

test('series: games of one fixture together, newest first, filtered by kind and star', () => {
  const r = rl(eintrag({ id: 1, n: 1, date: '2028-01-01' }), eintrag({ id: 1, n: 2, date: '2028-01-01', stern: true }), eintrag({ id: 2, date: '2028-02-01', stage: 'scrim' }), eintrag({ id: 3, date: '2028-01-15', stage: 'league' }));
  assert.deepEqual(W.serien(r).map((s) => [s.id, s.spiele.map((x) => x.n), s.art, s.stern]), [[2, [1], 'scrim', false], [3, [1], 'liga', false], [1, [1, 2], 'rlcs', true]]);
  assert.deepEqual(W.serien(r, 'liga').map((s) => s.id), [3]);
  assert.deepEqual(W.serien(r, 'stern').map((s) => s.id), [1]);
  assert.deepEqual(W.serien({}).length, 0);
});

test('player values: the hub line by name, the rest from the recording', () => {
  const [, e] = eintrag();
  const w = W.spielerWerte(e);
  assert.deepEqual([w[0].tore, w[0].paraden, w[0].schuesse, w[0].note, w[0].buchstabe, w[0].wir], [1, 2, 4, 7, 'B', true]);
  assert.deepEqual([w[1].paraden, w[1].note], [null, null], 'no line for the bot, no rating');
  assert.deepEqual([w[2].name, w[2].wir, w[2].paraden], ['Vatira', false, 3]);
});

test('the coach: strengths and weaknesses from the game, and a drill of the hub for the biggest weakness', () => {
  const [, gut] = eintrag({ ich: { zonen: [20, 35, 45], ueberschall: 40 } });
  const a = W.trainer(gut);
  assert.ok(a.punkte.every((p) => p.gut));
  assert.equal(a.uebung, null);
  const [, schwach] = eintrag({ ich: { boostMin: 700, beruehrungen: 8, luft: 2 }, mit: { boostMin: 400, beruehrungen: 20 }, tore: [{ team: 1, weg: [0] }, { team: 1, weg: [0, 1] }], zeilen: [{ id: 1, name: 'Ich', wir: true, goals: 0, shots: 6, points: 200 }] });
  const b = W.trainer(schwach);
  assert.equal(b.punkte.length, 2, 'two weaknesses, no strength to name');
  assert.deepEqual(b.punkte.map((p) => p.text), ['Out of position: at {n} of {m} goals against your team you were in their half.', 'Few shots go in: {n} of {m}.']);
  assert.deepEqual(b.punkte[0].w, { n: 2, m: 2 });
  assert.equal(b.uebung, 'saving');
  const [, nurZuschauer] = eintrag();
  nurZuschauer.kurz.ich = null;
  assert.equal(W.trainer(nurZuschauer), null);
});

test('form: my values per game, and what changed from the first to the last third', () => {
  const liste = [];
  for (let i = 0; i < 9; i++) liste.push(eintrag({ id: i + 1, date: `2028-01-${String(i + 10)}`, ich: { kmh: 60 + i * 2, zonen: [30, 40, 30 + i] }, zeilen: [{ id: 1, name: 'Ich', wir: true, goals: 1, saves: 1, shots: 2, points: 300 + i * 40 }] }));
  const f = W.form(rl(...liste));
  assert.equal(f.length, 9);
  assert.deepEqual([f[0].kmh, f[8].kmh, f[0].quote], [60, 76, 50]);
  const v = W.veraenderung(f);
  assert.deepEqual(v.map((x) => x.text), ['Better rating: up {n} on average.', 'Faster: {n} km/h more on average than at the start.', 'More in attack: {n} % more of the time.'], 'the biggest change first');
  assert.deepEqual([v[0].w, v[1].w, v[0].gut], [{ n: 2.7 }, { n: 12 }, true]);
  assert.equal(W.form(rl(...liste), 7).length, 0, 'another season');
  assert.deepEqual(W.veraenderung(f.slice(0, 5)), [], 'too few games');
});

test('rival file: games against him, his goals and saves, my best scenes', () => {
  const r = rl(
    eintrag({ id: 1, szenen: [{ art: 'tor', t: 40, spieler: 0, wert: 4 }, { art: 'tor', t: 80, spieler: 2, wert: 3 }] }),
    eintrag({ id: 2, zeilen: [{ id: 1, name: 'Ich', wir: true }, { id: 31, name: 'Other', wir: false, saves: 1 }] }),
  );
  r.replays.spiele['2-1'].kurz.spieler[2].name = 'Other';
  r.replays.spiele['1-1'].kurz.spieler[2].tore = 2;
  const a = W.rivale(r, 30, 'Vatira');
  assert.deepEqual(a.spiele.map((x) => x.key), ['1-1']);
  assert.deepEqual([a.tore, a.paraden, a.kmh], [2, 3, 60]);
  assert.deepEqual(a.szenen.map((s) => [s.t, s.key]), [[40, '1-1']]);
});

test('season review: best scenes of the season, the game with my best rating, and the rating from first to now', () => {
  const r = rl(
    eintrag({ id: 1, date: '2028-01-01', wertung: 78, szenen: [{ art: 'tor', t: 10, spieler: 0, wert: 3.5 }] }),
    eintrag({ id: 2, date: '2028-02-01', wertung: 85, zeilen: [{ id: 1, name: 'Ich', wir: true, goals: 3, points: 800 }], szenen: [{ art: 'rettung', t: 50, spieler: 0, wert: 2 }, { art: 'tor', t: 70, spieler: 1, wert: 4 }] }),
    eintrag({ id: 3, saison: 1, wertung: 60, szenen: [{ art: 'tor', t: 5, spieler: 0, wert: 9 }] }),
  );
  const b = W.rueckblick(r, 2, 90);
  assert.equal(b.spiele, 2);
  assert.deepEqual(b.szenen.map((s) => [s.key, s.t]), [['1-1', 10], ['2-1', 50]]);
  assert.deepEqual([b.bestes.key, b.bestes.buchstabe, b.bestes.tore], ['2-1', 'A+', 3]);
  assert.deepEqual(b.wertung, [78, 90]);
});
