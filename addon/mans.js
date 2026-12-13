'use strict';
// All rules for 2, 4 and 6 Mans. No side effects besides the table they are given, no language.
// Runs in the main process (mans-ablauf.js) and in the hub window (mans-fenster.js). R are the rules of regeln.js.
// n is the size of a team. A table has one row per mode for every player: [MMR, won, lost], my own has a fourth number, all rounds ever.
module.exports = (R) => {
  const MODI = { 1: '2 Mans', 2: '4 Mans', 3: '6 Mans' };
  const START = 1000, UNTEN = 100;
  const K = 40, K_NEU = 110, EINSTUFUNG = 5; // the first rounds count more, once in a career
  const RUNDEN = 3; // per evening
  const VERLASSEN = 30;
  const MINDESTENS = 10; // rounds in a month for the prize money
  const PREIS = [2000, 1000, 500], XP = { sieg: 40, niederlage: 20 };
  const LOBBYS = { 1: 40, 2: 24, 3: 20 }; // what the others play on a day without a tournament
  const RAENGE = [['S', 1250], ['A', 1100], ['B', 950], ['C', 0]];
  const REIHE = { 1: [], 2: [0], 3: [0, 1, 1] }; // which captain picks, whoever is left goes to the short side
  const GLUECK = 160, CLUBKOLLEGE = 40;

  const mittel = (liste) => liste.reduce((a, b) => a + b, 0) / liste.length;
  const rang = (mmr) => RAENGE.find(([, ab]) => mmr >= ab)[0];
  const erwartet = (a, b) => 1 / (1 + 10 ** ((b - a) / 400)); // from MMR
  const siegchance = (a, b) => 1 / (1 + 10 ** ((b - a) / 11)); // from strength, fitted to the hub's own best of 3
  // A row of random numbers that is always the same for the same words.
  function wuerfel(...teile) {
    let s = Math.floor(R.zufall(teile.join('|')) * 4294967296);
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- Table ----
  const zeile = (ich) => (ich ? [START, 0, 0, 0] : [START, 0, 0]);
  const neu = (ich) => [zeile(ich), zeile(ich), zeile(ich)];
  const eingestuft = (z) => z.length < 4 || z[3] >= EINSTUFUNG;
  const schritt = (z, chance, gewonnen) => Math.round((eingestuft(z) ? K : K_NEU) * ((gewonnen ? 1 : 0) - chance)) || (gewonnen ? 1 : -1);
  function buchen(z, d, gewonnen) {
    const vorher = z[0];
    z[0] = Math.max(UNTEN, z[0] + d);
    z[gewonnen ? 1 : 2]++;
    if (z.length > 3) z[3]++;
    return z[0] - vorher;
  }
  // teams: two lists of ids, sieger: 0 or 1. Returns what everybody wins or loses.
  function runde(tab, n, teams, sieger) {
    const schnitt = teams.map((t) => mittel(t.map((id) => tab[id][n - 1][0]))), d = {};
    teams.forEach((t, i) => t.forEach((id) => { d[id] = schritt(tab[id][n - 1], erwartet(schnitt[i], schnitt[1 - i]), i === sieger); }));
    teams.forEach((t, i) => t.forEach((id) => { d[id] = buchen(tab[id][n - 1], d[id], i === sieger); }));
    return d;
  }
  const verlassen = (tab, id, n) => buchen(tab[id][n - 1], -VERLASSEN, false);
  // Whoever has never played is not in the ranking, only I can be that.
  const liste = (tab, n) => Object.keys(tab).map(Number).filter((id) => tab[id][n - 1].length < 4 || tab[id][n - 1][3] > 0).sort((a, b) => tab[b][n - 1][0] - tab[a][n - 1][0] || a - b);
  function neuerMonat(tab) { for (const zeilen of Object.values(tab)) for (const z of zeilen) z.splice(0, 3, Math.round(START + (z[0] - START) * 0.75), 0, 0); }

  // ---- Lobby. A person is { id, s: strength, c: club, r: MMR in this mode }. ----
  // The nearest ones by MMR, with some luck. I come first.
  const lobby = (kandidaten, ich, n, zufall) => [ich, ...kandidaten.filter((p) => p.id !== ich.id).map((p) => [Math.abs(p.r - ich.r) + zufall() * GLUECK, p]).sort((a, b) => a[0] - b[0] || a[1].id - b[1].id).slice(0, 2 * n - 1).map((x) => x[1])];
  const besteZuerst = (leute) => leute.slice().sort((a, b) => b.r - a.r || a.id - b.id);
  const bester = (frei, kapitaen) => frei.slice().sort((a, b) => b.r + (b.c === kapitaen.c ? CLUBKOLLEGE : 0) - a.r - (a.c === kapitaen.c ? CLUBKOLLEGE : 0) || a.id - b.id)[0];
  // How the teams come together. meine: the ids I picked as a captain, bis: only show this many picks.
  // dran: the captain whose turn it is (0 is the better one), null when the teams stand. null as a whole: somebody picked is not there (any more).
  function wahl(leute, ich, meine = [], bis = Infinity) {
    const n = leute.length / 2, [a, b, ...frei] = besteZuerst(leute), teams = [[a], [b]], offen = meine.slice();
    const nimm = (i, p) => { teams[i].push(p); frei.splice(frei.indexOf(p), 1); };
    for (const [k, i] of REIHE[n].entries()) {
      const selbst = teams[i][0].id === ich;
      if (k >= bis || (selbst && !offen.length)) return { teams, frei, dran: i, selbst, zug: k };
      const p = selbst ? frei.find((x) => x.id === offen[0]) : bester(frei, teams[i][0]);
      if (!p) return null;
      if (selbst) offen.shift();
      nimm(i, p);
    }
    if (offen.length) return null;
    if (frei.length) nimm(teams[0].length < n ? 0 : 1, frei[0]);
    return { teams, frei, dran: null, selbst: false, zug: REIHE[n].length };
  }
  // Both teams as ids, mine first, or null if the picks do not fit.
  function teile(leute, ich, meine) {
    const w = wahl(leute, ich, meine);
    if (!w || w.dran != null) return null;
    const ids = w.teams.map((t) => t.map((p) => p.id));
    return ids[0].includes(ich) ? ids : ids.reverse();
  }

  // ---- The others ----
  // leute: [{ id, s }] without me. Everybody has a row in the table.
  function tag(tab, leute, zufall) {
    if (leute.length < 6) return;
    for (const n of [1, 2, 3]) {
      for (let i = 0; i < LOBBYS[n]; i++) {
        const alle = leute.map((p) => ({ ...p, r: tab[p.id][n - 1][0] })), erster = alle[Math.floor(zufall() * alle.length)];
        const { teams } = wahl(lobby(alle, erster, n, zufall), null);
        runde(tab, n, teams.map((t) => t.map((p) => p.id)), zufall() < siegchance(mittel(teams[0].map((p) => p.s)), mittel(teams[1].map((p) => p.s))) ? 0 : 1);
      }
    }
  }

  // ---- The career ----
  const kraft = (p) => p.rating + (p.form || 0);
  const region = (state) => (R.meinClub(state) || {}).region || null;
  // Every active player of a region with a club, without me.
  function leute(state, gebiet) {
    const clubs = new Set((state.teams || []).filter((c) => !c.national && c.region === gebiet).map((c) => c.id));
    return (state.players || []).filter((p) => p.id !== state.userPlayerId && !p.retired && clubs.has(p.teamId));
  }
  const runden = (rl, heute) => (rl.mans.runden.tag === heute ? rl.mans.runden.n : 0);
  // The people for my next round of today. Always the same ones, so nobody gets easier opponents by trying again.
  function lobbyHeute(state, rl, n) {
    const heute = state.currentDate, { tab } = rl.mans, ich = R.spieler(state, state.userPlayerId);
    const person = (p) => ({ id: p.id, s: kraft(p), c: p.teamId, r: tab[p.id][n - 1][0] });
    const andere = leute(state, rl.mans.region).filter((p) => tab[p.id] && R.verfuegbar(p, heute)).map(person);
    return andere.length < 2 * n - 1 ? null : lobby(andere, person(ich), n, wuerfel(state.startDate, 'mans', heute, runden(rl, heute) + 1, n));
  }
  // null: a round can start right now. Otherwise the reason and the next day with a free evening.
  function zu(state, rl) {
    const heute = state.currentDate;
    let grund = R.planbar(state, rl, heute, 1, null, 0);
    if (grund === 'evenings' && rl.mans.tage.includes(heute)) grund = null;
    if (!grund && (rl.mans.offen || state.pendingMatch != null)) return { grund: 'offen', ab: null };
    if (!grund && runden(rl, heute) >= RUNDEN) grund = 'runden';
    if (!grund) return null;
    for (let i = 1; i <= 60; i++) { const tag = R.plusTage(heute, i); if (R.planbar(state, rl, tag, 1, null, 0) === null) return { grund, ab: tag }; }
    return { grund, ab: null };
  }

  return {
    MODI, START, EINSTUFUNG, RUNDEN, VERLASSEN, MINDESTENS, PREIS, XP, REIHE, RAENGE,
    rang, erwartet, siegchance, wuerfel, neu, eingestuft, schritt, runde, verlassen, liste, neuerMonat, lobby, bester, wahl, teile, tag, kraft, region, leute, runden, lobbyHeute, zu,
  };
};
