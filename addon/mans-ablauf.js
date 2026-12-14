'use strict';
// The Mans in the hub's main process: the ranking day by day, starting and leaving a round, its result. The rules are in mans.js.
// Everything is in rl.mans, from the first visit of the page on. A round is a friendly of the hub with mixed line-ups, rlhu 'm1', 'm2' and so on.

function erstelle({ R, M, post, satz, neuePartie, grantXp, geldDazu }) {
  const VORGESCHICHTE = [4, 24]; // months and days the ranking has already been running
  const monat = (tag) => tag.slice(0, 7);
  const ich = (state) => state.userPlayerId;
  const gemischt = (state, ...teile) => R.wuerfel(state.startDate, 'mans', ...teile);

  // ---- The people of the region ----
  function anfangen(state, m, region) {
    const leute = M.leute(state, region).map((p) => ({ id: p.id, s: M.kraft(p) })), [monate, tage] = VORGESCHICHTE;
    const tab = Object.fromEntries(leute.map((p) => [p.id, M.neu(false)]));
    for (let i = 0; i < monate; i++) {
      for (let k = 0; k < tage; k++) M.tag(tab, leute, gemischt(state, 'vorher', region, i, k));
      M.neuerMonat(tab);
    }
    // And this month up to yesterday.
    for (let d = `${monat(state.currentDate)}-01`; d < state.currentDate; d = R.plusTage(d, 1)) if (!R.sperre(state, d)) M.tag(tab, leute, gemischt(state, 'tag', d));
    Object.assign(m, { region, tab });
  }
  function anlegen(state, rl) {
    const region = M.region(state);
    if (!region) return false;
    const m = {
      v: 1, monat: monat(state.currentDate), heute: state.currentDate, tage: [], runden: { tag: state.currentDate, n: 0 }, weg: null, naechste: 1,
      verlauf: { 1: [], 2: [], 3: [] }, letzte: [], offen: null, ergebnis: null, ende: null,
    };
    anfangen(state, m, region);
    m.tab[ich(state)] = M.neu(true);
    m.gestern = reihenfolge(m);
    rl.mans = m;
    return true;
  }
  const reihenfolge = (m) => Object.fromEntries([1, 2, 3].map((n) => [n, M.liste(m.tab, n).slice(0, 100)]));
  // Who has retired or moved away is gone, new ones start at 1000.
  function pflegen(state, m) {
    const leute = M.leute(state, m.region), da = new Set(leute.map((p) => p.id));
    for (const id of Object.keys(m.tab).map(Number)) if (id !== ich(state) && !da.has(id)) delete m.tab[id];
    for (const p of leute) m.tab[p.id] ||= M.neu(false);
    return leute.map((p) => ({ id: p.id, s: M.kraft(p) }));
  }

  // ---- One day ----
  function tag(state, rl, heute) {
    const m = rl.mans;
    if (heute <= m.heute) return;
    Object.assign(m, { heute, ergebnis: null });
    aufraeumen(state, rl, heute);
    const leute = pflegen(state, m);
    if (monat(heute) > m.monat) monatsende(state, rl, heute);
    m.gestern = reihenfolge(m);
    if (!R.sperre(state, heute)) M.tag(m.tab, leute, gemischt(state, 'tag', heute));
    m.tage = m.tage.filter((d) => d > R.plusTage(heute, -15));
  }
  function monatsende(state, rl, heute) {
    const m = rl.mans, vorbei = m.monat, gespielt = (id, n) => m.tab[id][n - 1][1] + m.tab[id][n - 1][2];
    m.monat = monat(heute);
    const modi = [1, 2, 3].map((n) => {
      const liste = M.liste(m.tab, n), p = liste.indexOf(ich(state)) + 1, runden = gespielt(ich(state), n), erster = liste.find((id) => gespielt(id, n) >= M.MINDESTENS);
      return {
        n, p: runden ? p : 0, genug: runden >= M.MINDESTENS, r: m.tab[ich(state)][n - 1][0],
        preis: runden >= M.MINDESTENS && p <= M.PREIS.length ? M.PREIS[p - 1] * R.geldMal(state) : 0, erster: erster == null ? null : (R.spieler(state, erster) || {}).name || null,
      };
    });
    M.neuerMonat(m.tab);
    for (const x of modi) { x.neu = m.tab[ich(state)][x.n - 1][0]; m.verlauf[x.n] = []; }
    if (!modi.some((x) => x.p)) return;
    m.ende = { monat: vorbei, modi };
    const preis = modi.reduce((n, x) => n + x.preis, 0);
    if (preis) geldDazu(state, preis);
    post(state, satz('Mans: {month} is over', { month: vorbei }), ...modi.filter((x) => x.p).map((x) => satz('{mode}: place {n}.', { mode: M.MODI[x.n], n: x.p })), preis && satz('Your prize money is {m}.', { m: preis }));
  }

  // ---- A round ----
  const partie = (state, m) => (m.offen && state.fixtures.find((f) => f.rlhu === m.offen.id)) || null;
  function entfernen(state, m) {
    const fx = partie(state, m);
    if (fx) state.fixtures.splice(state.fixtures.indexOf(fx), 1);
    m.offen = null;
  }
  // Only possible if the add-on was gone in between or the season has changed. That costs nothing.
  function aufraeumen(state, rl, heute) {
    const m = rl.mans, fx = m.offen && partie(state, m);
    if (m.offen && (!fx || fx.date < heute)) entfernen(state, m);
  }
  function clubWechsel(state, rl) {
    const m = rl.mans, region = M.region(state);
    if (!m) return;
    entfernen(state, m);
    if (!region || region === m.region) return;
    const meine = m.tab[ich(state)];
    anfangen(state, m, region);
    m.tab[ich(state)] = meine;
    m.gestern = reihenfolge(m);
  }
  // The hub wants two different clubs: that of the other captain, or of somebody else over there, or the strongest of the region.
  function gegnerClub(state, teams, region) {
    const mein = state.userTeamId, fremd = teams[1].map((id) => R.spieler(state, id).teamId).find((id) => id !== mein);
    return fremd ?? (state.teams || []).filter((c) => !c.national && c.region === region && c.id !== mein).map((c) => c.id).sort((a, b) => R.staerke(state, b) - R.staerke(state, a) || a - b)[0];
  }
  function starten(state, rl, { n, runde, meine }) {
    const m = rl.mans, heute = state.currentDate;
    if (!m || ![1, 2, 3].includes(n) || !Array.isArray(meine) || runde !== M.runden(rl, heute) + 1 || M.zu(state, rl)) return false;
    const leute = M.lobbyHeute(state, rl, n), teams = leute && M.teile(leute, ich(state), meine), gast = teams && gegnerClub(state, teams, m.region);
    if (gast == null) return false;
    const id = `m${m.naechste++}`, fx = neuePartie(state, { rlhu: id, date: heute, bestOf: 3, stage: 'mans', homeId: state.userTeamId, awayId: gast, teamSize: n, lineups: { [state.userTeamId]: teams[0], [gast]: teams[1] } });
    if (!m.tage.includes(heute)) m.tage.push(heute);
    Object.assign(m, { offen: { id, n, fx: fx.id, teams }, ergebnis: null, ende: null });
    return true;
  }
  const merken = (m, n, id) => { m.verlauf[n] = [...m.verlauf[n], m.tab[id][n - 1][0]].slice(-16); };
  // Leaving when the teams stand, here or with the hub's own button.
  function verlassen(state, rl) {
    const m = rl.mans, { n } = m.offen;
    m.offen = null;
    M.verlassen(m.tab, ich(state), n);
    merken(m, n, ich(state));
    Object.assign(m, { runden: { tag: state.currentDate, n: M.RUNDEN }, weg: state.currentDate });
  }
  function ergebnis(state, rl, fx) {
    const m = rl.mans, { n, teams } = m.offen, selbst = !!fx.userPlayed, gewonnen = fx.homeWins > fx.awayWins, kapitaen = R.spieler(state, teams[1][0]);
    m.offen = null;
    const vorher = Object.fromEntries(teams.flat().map((id) => [id, m.tab[id][n - 1][0]])), d = M.runde(m.tab, n, teams, gewonnen ? 0 : 1);
    m.runden = { tag: fx.date, n: M.runden(rl, fx.date) + 1 };
    merken(m, n, ich(state));
    const xp = Math.round((gewonnen ? M.XP.sieg : M.XP.niederlage) * (selbst ? 1 : 0.5));
    // A captain from my own club is no rival.
    const rivale = kapitaen && kapitaen.teamId !== state.userTeamId ? kapitaen : null;
    m.letzte = [{ n, tag: fx.date, wir: fx.homeWins, sie: fx.awayWins, gegen: teams[1].map((id) => (R.spieler(state, id) || {}).name), d: d[ich(state)] }, ...m.letzte].filter((e, i) => i < 8 || e.tag > R.plusTage(fx.date, -15)); // as long as the days in m.tage, for the calendars
    m.ergebnis = {
      n, runde: m.runden.n, teams, vorher, d, wir: fx.homeWins, sie: fx.awayWins, spiele: fx.games.map((g) => [g.homeGoals || 0, g.awayGoals || 0]), mvp: fx.mvpId ?? null, xp, selbst, rivale: rivale && rivale.name,
    };
    if (rivale) {
      rl.zoff[rivale.id] = Math.min(R.ZOFF_MAX, (rl.zoff[rivale.id] || 0) + 0.25);
      rl.rivalenListe = R.rivalenListe(state, rl);
    }
    grantXp(state, xp);
  }

  const aktionen = {
    mans: (state, rl) => !!rl.mans || anlegen(state, rl),
    'mans-start': starten,
    'mans-weg'(state, rl) {
      const m = rl.mans;
      if (!m || !m.offen || state.pendingMatch != null) return false;
      const fx = partie(state, m);
      verlassen(state, rl);
      if (fx) state.fixtures.splice(state.fixtures.indexOf(fx), 1);
      return true;
    },
    // The page about the last month has been read.
    'mans-monat'(state, rl) { if (!rl.mans) return false; rl.mans.ende = null; return true; },
  };
  // What ultimate.js has to know about a match of ours, null if it is none.
  const zustaendig = (state, rl, fx) => {
    const o = rl.mans && rl.mans.offen;
    return o && o.id === fx.rlhu ? { geheim: true, titel: M.MODI[o.n].toUpperCase(), fertig: () => ergebnis(state, rl, fx), aus: () => verlassen(state, rl) } : null;
  };

  return { tag, clubWechsel, aktionen, zustaendig };
}

module.exports = { erstelle };
