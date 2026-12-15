'use strict';
// A fixed 2v2 partner (W-0015) and the press conference (W-0014), through the real ultimate.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../addon/regeln.js');
const PK = require('../addon/presse.js')(R);
const { start, sicher, ohnePartner, spieler } = require('./umgebung.js');
const { ICH, MEIN } = require('./laufend.js');

function show(aktion, siege) {
  const x = start((s) => { s.kickoffBook.gelernt = ['delay']; });
  x.tu({ art: 'start' });
  ohnePartner(x);
  const e = sicher(x, { art: 'show', ids: [31], partner: null, tag: '2028-02-26', bo: 3, ...aktion });
  x.weiter('next');
  x.weiter('next');
  const fx = x.s.fixtures.find((f) => f.rlhu === e.id);
  siege.forEach((wir) => x.engine.applyUserResult(x.s, fx, { wir }, x.rand));
  return { ...x, e, fx };
}

// ---- Duo ----
test('chemistry grows with every 2v2 together, more after a win, and fades without games', () => {
  const rl = {};
  R.chemieNach(rl, 6, true, '2028-02-01');
  R.chemieNach(rl, 6, false, '2028-02-08');
  assert.deepEqual(rl.chemie[6], { c: 20, spiele: 2, s: 1, n: 1, zuletzt: '2028-02-08' });
  R.chemieWoche(rl, '2028-02-14');
  assert.equal(R.chemie(rl, 6), 20, 'not a week yet');
  R.chemieWoche(rl, '2028-02-21');
  assert.equal(R.chemie(rl, 6), 19);
  for (let i = 0; i < 20; i++) R.chemieNach(rl, 6, true, '2028-03-01');
  assert.equal(R.chemie(rl, 6), 100);
  assert.deepEqual([R.duoStaerke(10), R.duoStaerke(25), R.duoStaerke(60), R.duoZuschauer(64)], [0, 1, 2, 13]);
  assert.equal(R.chemie({}, 5), 0);
});

test('in a 2v2 showmatch the chemistry makes both of us stronger and brings more viewers', () => {
  const x = start();
  x.tu({ art: 'start' });
  const rl = x.s.rlhu, fx = { rlhu: 1, stage: 'showmatch', teamSize: 2, homeId: MEIN, awayId: 10, lineups: { [MEIN]: [ICH, 6], 10: [30, 31] } };
  assert.equal(R.bonus(x.s, rl, fx, ICH), 0);
  rl.chemie = { 6: { c: 64 } };
  assert.deepEqual([R.bonus(x.s, rl, fx, ICH), R.bonus(x.s, rl, fx, 6), R.bonus(x.s, rl, fx, 30)], [2, 2, 0]);
  assert.equal(R.bonus(x.s, rl, { ...fx, teamSize: 1, lineups: { [MEIN]: [ICH] } }, ICH), 0);
  const e = { gegner: [30, 31], partner: 6, bo: 3, aktionen: {}, st: 'accepted', basis: 20 };
  const mit = R.showErtrag(x.s, rl, e).zuschauer;
  rl.chemie = {};
  assert.ok(Math.abs(R.showErtrag(x.s, rl, e).zuschauer * 1.13 - mit) <= 2, 'thirteen per cent more at chemistry 64');
});

test('a played 2v2 showmatch counts for the chemistry with that partner', () => {
  const x = show({ ids: [30, 31], partner: 6, tag: '2028-02-27' }, [true, true]);
  assert.deepEqual(x.s.rlhu.chemie[6], { c: 12, spiele: 1, s: 1, n: 0, zuletzt: '2028-02-27' });
});

// ---- Press conference ----
test('the occasion: a rival first, then a final or a streak of five', () => {
  assert.equal(PK.anlass({ rivale: 30, gewonnen: true }), 'rivale_sieg');
  assert.equal(PK.anlass({ rivale: 30, finale: true, gewonnen: false }), 'rivale_niederlage');
  assert.equal(PK.anlass({ rivale: null, finale: true, gewonnen: true }), 'sieg');
  assert.equal(PK.anlass({ rivale: null, serie: 5, gewonnen: false }), 'niederlage');
  assert.equal(PK.anlass({ rivale: null, serie: 4, gewonnen: true }), null);
  for (const liste of Object.values(PK.FRAGEN)) { assert.equal(liste.length, 3); for (const [, a] of liste) assert.equal(a.length, 3); }
});

test('after a showmatch against a rival: three answers with their effects, then news and his post', () => {
  const x = show({ ids: [31] }, [true, true]);
  const rl = x.s.rlhu;
  assert.ok(rl.rivalenListe.includes(31), 'the test career has 31 as a rival');
  const o = rl.presse.offen;
  assert.deepEqual([o.anlass, o.kontext.rivale, o.antworten], ['rivale_sieg', 31, []]);
  const vorher = { f: spieler(x.s, ICH).followers, r: rl.extra[31] || 0, t: x.s.trust, posts: x.s.social.posts.length, news: x.s.news.length };
  const f = PK.folgen(x.s, 'frech', true);
  assert.deepEqual(x.tu({ art: 'presse', wahl: 'frech' }), { ok: true });
  assert.equal(spieler(x.s, ICH).followers, vorher.f + f.follower);
  assert.equal(rl.extra[31], vorher.r + 15 / 4);
  assert.equal(x.s.trust, Math.max(0, vorher.t - 3));
  assert.equal(x.tu({ art: 'presse', wahl: 'laut' }).ok, false);
  x.tu({ art: 'presse', wahl: 'bescheiden' });
  x.tu({ art: 'presse', wahl: 'selbst' });
  assert.equal(rl.presse.offen, null);
  assert.equal(rl.presse.zuletzt, x.s.currentDate);
  assert.equal(x.s.news.length, vorher.news + 1);
  assert.match(x.s.news[0].body, /Replay|replay/, 'the boldest answer makes the news');
  assert.equal(x.s.social.posts.length, vorher.posts + 1);
  assert.deepEqual([x.s.social.posts[0].authorId, x.s.social.posts[0].mine], [31, false]);
  assert.equal(x.tu({ art: 'presse', wahl: 'frech' }).ok, false, 'nothing open any more');
});

test('a press conference can be skipped, and the next one waits a week', () => {
  const x = show({ ids: [31] }, [false, false]);
  assert.equal(x.s.rlhu.presse.offen.anlass, 'rivale_niederlage');
  assert.deepEqual(x.tu({ art: 'presse-weg' }), { ok: true });
  assert.equal(x.s.rlhu.presse.offen, null);
  assert.equal(x.tu({ art: 'presse-weg' }).ok, false);
});
