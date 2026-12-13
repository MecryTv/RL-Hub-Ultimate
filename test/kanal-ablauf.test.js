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
  assert.deepEqual(x.nimm('cutter', 1), { ok: true });
  assert.equal(x.geld(), 99000, 'half a month at least');
  assert.equal(x.team.leute.cutter, 1);
  assert.equal(x.kanal.letztes.werte.m, 1000);
  x.bis('2028-03-01');
  assert.equal(x.geld(), 97000);
  assert.deepEqual(x.nimm('thumb', 1), { ok: true });
  assert.equal(x.geld(), 95800);
  x.bis('2028-03-31');
  assert.equal(x.geld(), 95800, 'not a second time in the same month');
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
