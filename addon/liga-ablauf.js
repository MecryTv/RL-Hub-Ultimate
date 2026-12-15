'use strict';
// The Ultimate League in the hub's main process: draws, matchdays, the tree, titles, the next league. The rules are in liga.js.
// There are two in every season of the hub, l.teil says which: 'fall' before Christmas and 'spring' from January on. Both have their own draw, tree, titles, promotion and relegation.
// Everything is in rl.liga. The league belongs to the career: it is there as soon as the player has a club, and nobody has to start it. My own matches are friendlies of the hub (rlhu 'l1', 'l2' and so on), all others are calculated.

function erstelle({ R, L, post, satz, neuePartie, grantXp, geldDazu, abstimmen }) {
  const ich = (state) => state.userPlayerId, GRUPPE = 'ABCD', LIGA = 'Ultimate League';
  const gemischt = (state, l, ...teile) => R.wuerfel(state.startDate, 'liga', l.season, l.teil, ...teile);
  const clubs = (state) => { const alle = new Map(L.welt(state).map((c) => [c.id, c])); return (id) => alle.get(id) || { id, s: 50, p: [] }; };
  const meine = (state, l) => L.divisionVon(l, state.userTeamId);
  const name = (state, id) => (R.club(state, id) || {}).name || '?';

  // ---- One league ----
  function saison(state, l, teil, divisionen) {
    const turniere = R.turniere(state), termine = divisionen.every((c) => c.length >= L.MINDESTENS) ? L.termine(turniere, teil) : null;
    Object.assign(l, {
      season: state.season, teil, wechsel: L.wechsel(turniere), jahr: termine ? Number(termine.ko[3].slice(0, 4)) : null, termine, div: divisionen.map((c) => ({ c, g: null, folge: null, tab: null, baum: null })),
      st: {}, tag: 0, ko: 0, letzte: [], offen: null, ergebnis: null, gesehen: { los1: false, los2: false }, belegt: [], neu: 0, zuSpaet: false, verpasst: false, einzeln: false, fertig: false,
    });
    l.stDiv = meine(state, l);
  }
  const vergeben = (rl, d) => rl.plan.some((e) => e.tag === d && [...R.OFFEN, 'played'].includes(e.st)) || ((rl.mans || {}).tage || []).includes(d);
  // A matchday does not land on an evening that is already planned. Possible when the league is opened for the first time, and in January, when the new dates are only just known.
  function ausweichen(state, rl, l) {
    const voll = (d) => R.sperre(state, d) || vergeben(rl, d);
    const alle = () => [...l.termine.tage, ...l.termine.ko, l.termine.los2];
    for (const liste of [l.termine.tage, l.termine.ko]) {
      liste.forEach((d, i) => {
        if (d < state.currentDate || !voll(d)) return;
        const neu = [1, 2, 3, 4, 5].map((n) => R.plusTage(d, n)).find((x) => !voll(x) && !alle().includes(x));
        if (neu) liste[i] = neu;
      });
    }
  }
  const heuteTeil = (state) => L.teilAm(R.turniere(state), state.currentDate);
  function anlegen(state, rl) {
    const welt = L.welt(state);
    if (!R.meinClub(state) || !welt.length) return false;
    const l = { v: 2, heute: state.currentDate, naechste: 1, titel: [], historie: [] };
    saison(state, l, heuteTeil(state), L.einteilen(welt));
    rl.liga = l;
    try { einsteigen(state, rl); } catch (e) { delete rl.liga; throw e; } // better none than half a league
    return true;
  }
  function vonSelbst(state, rl) {
    if (rl.liga || !anlegen(state, rl)) return;
    const l = rl.liga, i = meine(state, l);
    if (l.termine && !l.zuSpaet && i >= 0) post(state, satz('Ultimate League: your club is in'), satz('You play in division {n}. Your matches are in the calendar, everything else is under Ultimate.', { n: i + 1 }));
  }
  // From the time with one league a year and groups of up to twelve clubs: the titles and the order of the clubs stay, the league of today begins anew.
  function umstellen(state, rl) {
    const alt = rl.liga;
    if (!alt || alt.v === 2) return;
    if (alt.offen) entfernen(state, alt);
    const l = { v: 2, heute: state.currentDate, naechste: alt.naechste, titel: alt.titel, historie: alt.historie };
    saison(state, l, heuteTeil(state), L.neuEinteilen(alt.div.map((d) => ({ c: d.c, hoch: [], runter: [] })), L.welt(state)));
    rl.liga = l;
    einsteigen(state, rl);
  }
  // Into a league that is already running.
  function einsteigen(state, rl) {
    const l = rl.liga, heute = state.currentDate;
    if (l.termine) {
      ausweichen(state, rl, l);
      const { los1, tage, los2, ko } = l.termine;
      // What has already been played is calculated, also for my club, and brings no titles.
      if (los1 <= heute) gruppen(state, l);
      while (l.tag < L.SPIELTAGE && tage[l.tag] < heute) spieltag(state, l);
      if (los2 <= heute && l.tag >= L.SPIELTAGE) baum(state, l);
      while (l.div[0].baum && l.ko < 4 && ko[l.ko] < heute) runde(state, l);
      l.neu = l.tag; // how many matchdays were played without me, for a note on the page
      if (l.zuletzt) l.zuletzt.gemeldet = true;
      // Titles only for what is still to come.
      Object.assign(l, { verpasst: l.tag >= L.SPIELTAGE, fertig: l.ko === 4, zuSpaet: l.ko === 4 });
    }
    belegen(state, l);
    if (l.termine) heuteDran(state, rl, heute);
  }
  // The days with a match of my club, for the planner of scrims and Mans. Until the second draw every day of the tree counts.
  function belegen(state, l) {
    const d = l.div[meine(state, l)], id = state.userTeamId;
    if (!l.termine || !d) { l.belegt = []; return; }
    const { tage, ko } = l.termine;
    l.belegt = [...(l.ergebnis ? [l.heute] : []), ...tage.filter((_, k) => k >= l.tag && (!d.g || L.gegnerAm(d, id, k) != null)), ...ko.filter((_, r) => r >= l.ko && (!d.baum || L.koPartie(d, id, l.ko)))];
  }

  // ---- Draws ----
  function gruppen(state, l) {
    const von = clubs(state);
    l.div.forEach((d, i) => {
      Object.assign(d, L.gruppenLosen(d.c.map(von), gemischt(state, l, 'los1', i)));
      d.tab = Object.fromEntries(d.c.map((id) => [id, L.neueZeile()]));
    });
  }
  function baum(state, l) {
    l.div.forEach((d, i) => {
      const paare = L.baumLosen(d.g.map((g) => L.ordnen(g, d.tab).slice(0, L.WEITER)), gemischt(state, l, 'los2', i));
      d.baum = [paare.map(([a, b]) => [a, b, null, null]), ...[4, 2, 1].map((n) => Array.from({ length: n }, () => [null, null, null, null]))];
    });
  }

  // ---- Matchdays ----
  function zaehlen(l, e) {
    for (const [id, z] of Object.entries(e.z)) { const x = (l.st[id] ||= [0, 0, 0, 0, 0]); z.forEach((n, i) => { x[i] += n; }); }
    if (e.mvp != null && l.st[e.mvp]) l.st[e.mvp][4]++;
  }
  // My club's side of a match.
  const seite = (state, a, b, sa, sb) => (a === state.userTeamId ? { gegner: b, wir: sa, sie: sb } : { gegner: a, wir: sb, sie: sa });
  const WEITER = ['You are through to the quarterfinal.', 'You are through to the semifinal.', 'You are through to the final.', 'You win the final.'];
  // The result of my club's last match as a message, once. Played, simulated or calculated without me.
  function melden(state, l) {
    const z = l.zuletzt, sieg = z.wir > z.sie, werte = { us: name(state, state.userTeamId), them: name(state, z.gegner), score: `${z.wir}:${z.sie}` };
    z.gemeldet = true;
    post(state, satz(sieg ? 'Ultimate League: {us} beat {them} {score}' : 'Ultimate League: {us} lose to {them} {score}', werte),
      z.art === 'tag' ? satz('Matchday {n} of {total}: you are now in place {p} in group {x}.', { n: z.n + 1, total: L.SPIELTAGE, p: z.platz, x: GRUPPE[z.gruppe] })
        : satz(sieg ? WEITER[z.n] : z.n === 3 ? 'You lose the final.' : 'The league is over for you.'));
  }
  const passt = (e, a, b) => !!e && ((e.a === a && e.b === b) || (e.a === b && e.b === a));
  // Plays the next matchday in the whole world. eigene: the result of my own match if I have played it.
  function spieltag(state, l, eigene) {
    const von = clubs(state), k = l.tag, mein = meine(state, l), zeilen = [];
    if (!l.div.every((d) => d.tab)) throw new Error('league without a table');
    // All matches first, then the tables. A fault while playing must not leave half a matchday behind, it is tried again the next day.
    const alle = l.div.flatMap((d, i) => d.g.flatMap((g, gi) => (L.spielplan(g.length)[k] || []).map(([x, y], n) => {
      const a = g[x], b = g[y];
      return { d, g, hier: i === mein, e: i === mein && passt(eigene, a, b) ? eigene : L.partie(von(a), von(b), gemischt(state, l, 'tag', k, i, gi, n)) };
    })));
    l.tag++;
    let meins = null;
    for (const { d, g, hier, e } of alle) {
      L.eintragen(d.tab, e);
      if (hier) zaehlen(l, e);
      if (hier && g.includes(state.userTeamId)) zeilen.push([e.a, e.b, e.sa, e.sb]);
      if (hier && (e.a === state.userTeamId || e.b === state.userTeamId)) meins = { d, g, e };
    }
    // The place only once the whole matchday is in the table.
    if (meins) { const { d, g, e } = meins; l.zuletzt = { art: 'tag', n: k, ...seite(state, e.a, e.b, e.sa, e.sb), platz: L.ordnen(g, d.tab).indexOf(state.userTeamId) + 1, gruppe: d.g.indexOf(g) }; }
    l.letzte.push(zeilen);
  }
  function runde(state, l, eigene) {
    const von = clubs(state), r = l.ko, mein = meine(state, l);
    l.div.forEach((d, i) => d.baum[r].forEach((m, n) => {
      const e = i === mein && passt(eigene, m[0], m[1]) ? eigene : L.partie(von(m[0]), von(m[1]), gemischt(state, l, 'ko', r, i, n), L.SIEGE[r]), gedreht = e.a !== m[0];
      [m[2], m[3]] = gedreht ? [e.sb, e.sa] : [e.sa, e.sb];
      if (r < 3) d.baum[r + 1][n >> 1][n % 2] = m[2] > m[3] ? m[0] : m[1];
      if (i === mein && m.slice(0, 2).includes(state.userTeamId)) l.zuletzt = { art: 'ko', n: r, ...seite(state, ...m) };
    }));
    l.ko++;
  }
  // After a day: what follows from it.
  function danach(state, rl) {
    const l = rl.liga, i = meine(state, l), d = l.div[i], id = state.userTeamId;
    if (l.zuletzt && !l.zuletzt.gemeldet) melden(state, l);
    belegen(state, l);
    if (!d) return;
    if (l.tag === L.SPIELTAGE && !l.einzeln) {
      l.einzeln = true;
      const schluessel = Object.keys(L.TITEL).filter((k) => L.TITEL[k].feld && L.beste(l.st, L.TITEL[k].feld)[0] === ich(state));
      if (L.gruppeVon(d, id) >= 0 && d.tab[id][0] > 0 && !d.tab[id][2]) schluessel.push('ungeschlagen');
      if (!l.verpasst) verleihen(state, l, i, schluessel);
    }
    if (l.ko === 4 && !l.fertig) {
      l.fertig = true;
      const m = L.koPartie(d, id, 3);
      if (m) verleihen(state, l, i, [(m[0] === id) === (m[2] > m[3]) ? 'meister' : 'finalist']);
    }
  }
  function verleihen(state, l, div, schluessel) {
    if (!schluessel.length) return;
    const geld = schluessel.reduce((n, k) => n + L.praemie(k, div), 0) * R.geldMal(state);
    for (const k of schluessel) l.titel.push({ k, div, jahr: l.jahr, teil: l.teil, season: l.season, datum: state.currentDate, text: L.titelText(k, div, l.jahr, l.teil) });
    geldDazu(state, geld);
    post(state, satz('Ultimate League: you won a title'), ...schluessel.map((k) => satz('{title}.', { title: L.titelText(k, div, l.jahr, l.teil) })), satz('Your prize money is {m}.', { m: geld }), satz('You can pick your title in your profile.'));
  }

  // ---- My own match ----
  const partieVon = (state, l) => (l.offen && state.fixtures.find((f) => f.rlhu === l.offen.id)) || null;
  // On the morning of the day. true if there is one, otherwise the day can be calculated.
  function partieHeute(state, rl, heute) {
    const l = rl.liga, d = l.div[meine(state, l)], k = l.termine.tage.indexOf(heute), r = l.termine.ko.indexOf(heute), mein = state.userTeamId;
    if (!d || heute !== state.currentDate || R.sperre(state, heute)) return false;
    const m = r >= 0 && r === l.ko ? L.koPartie(d, mein, r) : null, gegner = m ? (m[0] === mein ? m[1] : m[0]) : k >= 0 && k === l.tag ? L.gegnerAm(d, mein, k) : null;
    if (gegner == null || vergeben(rl, heute) || !R.verfuegbar(R.spieler(state, ich(state)), heute)) return false;
    // The best three who are there. If that is not enough, the next best ones play anyway.
    const drei = (id) => { const alle = R.kader(state, id); return [...alle.filter((p) => R.verfuegbar(p, heute)), ...alle.filter((p) => !R.verfuegbar(p, heute))].map((p) => p.id); };
    const wir = [ich(state), ...drei(mein).filter((id) => id !== ich(state))].slice(0, 3), sie = drei(gegner).slice(0, 3);
    if (wir.length < 3 || sie.length < 3) return false;
    const id = `l${l.naechste++}`, fx = neuePartie(state, { rlhu: id, date: heute, bestOf: m ? L.SIEGE[r] * 2 - 1 : 5, stage: 'league', homeId: mein, awayId: gegner, teamSize: 3, lineups: { [mein]: wir, [gegner]: sie } });
    l.offen = { id, fx: fx.id, art: m ? 'ko' : 'tag', n: m ? r : k };
    return true;
  }
  // A matchday or a round is today: with my match, or calculated right away.
  function heuteDran(state, rl, heute) {
    const l = rl.liga, { tage, ko } = l.termine, art = heute === tage[l.tag] && l.div[0].g ? 'tag' : heute === ko[l.ko] && l.div[0].baum ? 'ko' : null;
    if (art && !partieHeute(state, rl, heute)) { weiter(state, l, art); danach(state, rl); }
  }
  function entfernen(state, l) {
    const fx = partieVon(state, l);
    if (fx) state.fixtures.splice(state.fixtures.indexOf(fx), 1);
    l.offen = null;
  }
  const weiter = (state, l, art, eigene) => (art === 'ko' ? runde : spieltag)(state, l, eigene);
  function buchen(state, rl, e, selbst) {
    const l = rl.liga, { art, n } = l.offen, gewonnen = e.sa > e.sb, d = l.div[meine(state, l)];
    l.offen = null;
    weiter(state, l, art, e);
    l.ergebnis = { art, n, gegner: e.b, wir: e.sa, sie: e.sb, punkte: art === 'tag' ? L.PUNKTE[Math.min(e.sa, e.sb)][gewonnen ? 0 : 1] : null, ich: e.z[ich(state)] || null, mvp: e.mvp, div: l.div.indexOf(d) };
    if (selbst != null) {
      grantXp(state, Math.round((gewonnen ? L.XP.sieg : L.XP.niederlage) * (selbst ? 1 : 0.5)));
      abstimmen(rl, L.ABSTIMMUNG);
    }
    danach(state, rl);
  }
  function ergebnis(state, rl, fx) {
    const z = {};
    let ta = 0, tb = 0;
    for (const g of fx.games) {
      ta += g.homeGoals || 0;
      tb += g.awayGoals || 0;
      for (const x of [...(g.homeLines || []), ...(g.awayLines || [])]) { const y = (z[x.id] ||= [0, 0, 0, 0]); y[0]++; y[1] += x.goals || 0; y[2] += x.assists || 0; y[3] += x.saves || 0; }
    }
    buchen(state, rl, { a: fx.homeId, b: fx.awayId, sa: fx.homeWins, sb: fx.awayWins, ta, tb, z, mvp: fx.mvpId >= 0 ? fx.mvpId : null }, !!fx.userPlayed);
  }
  // Given up with the hub's button: lost without winning a game.
  function aufgeben(state, rl, fx) { buchen(state, rl, { a: fx.homeId, b: fx.awayId, sa: 0, sb: (fx.bestOf + 1) / 2, ta: 0, tb: 0, z: {}, mvp: null }, null); }

  // ---- One day ----
  // true: a draw, the player should have a look
  function tag(state, rl, heute) {
    const l = rl.liga;
    if (heute <= l.heute) return false;
    // The hub has started a season without us.
    if (l.season !== state.season) {
      abschliessen(state, rl);
      neueSaison(state, rl);
      einsteigen(state, rl);
      return false;
    }
    if (l.teil === 'fall' && l.wechsel && heute >= l.wechsel) {
      abschliessen(state, rl);
      naechsteLiga(state, rl, 'spring');
      if (l.termine) ausweichen(state, rl, l);
      belegen(state, l);
    }
    // Left open without the add-on, or the player's club has no match any more.
    if (l.offen) { const { art } = l.offen; entfernen(state, l); weiter(state, l, art); danach(state, rl); }
    Object.assign(l, { heute, ergebnis: null });
    if (!l.termine) return false;
    const { los1, tage, los2, ko } = l.termine, d = () => l.div[meine(state, l)], mein = state.userTeamId;
    let schau = false;
    // By date and not only on the day itself, so that a day that went wrong is made up for and the league never stands still.
    const nachholen = () => {
      while (l.div[0].g && l.tag < L.SPIELTAGE && tage[l.tag] < heute) { spieltag(state, l); danach(state, rl); }
      while (l.div[0].baum && l.ko < 4 && ko[l.ko] < heute) { runde(state, l); danach(state, rl); }
    };
    nachholen();
    if (heute >= los1 && !l.div[0].g) {
      gruppen(state, l);
      belegen(state, l);
      const g = L.gruppeVon(d(), mein);
      schau = g >= 0;
      if (schau) post(state, satz('Ultimate League: the groups are drawn'), satz('You are in group {x} of division {n}, with {names}.', { x: GRUPPE[g], n: meine(state, l) + 1, names: d().g[g].filter((id) => id !== mein).map((id) => name(state, id)).join(', ') }), satz('The first matchday is on {date}.', { date: tage[0] }));
    }
    if (heute >= los2 && l.tag >= L.SPIELTAGE && !l.div[0].baum) {
      baum(state, l);
      belegen(state, l);
      const m = L.koPartie(d(), mein, 0);
      schau = !!d();
      if (m) post(state, satz('Ultimate League: the bracket is drawn'), satz('In the round of 16 you play against {name} on {date}.', { name: name(state, m[0] === mein ? m[1] : m[0]), date: ko[0] }));
      else if (d()) post(state, satz('Ultimate League: the bracket is drawn'), satz('You are not in it this time.'));
    }
    nachholen();
    heuteDran(state, rl, heute);
    return schau;
  }

  // ---- New club, next league ----
  function clubWechsel(state, rl) {
    const l = rl.liga;
    if (!l) return;
    // rl.clubId is already the new one, the open match still belongs to the old one.
    if (l.offen) { const { art } = l.offen; entfernen(state, l); weiter(state, l, art); }
    const neu = meine(state, l);
    if (neu !== l.stDiv) l.st = {};
    l.stDiv = neu;
    danach(state, rl);
  }
  // Before the next league, and before the hub clears its matches. Normally everything is over by then.
  function abschliessen(state, rl) {
    const l = rl.liga;
    if (!l || !l.termine) return;
    if (l.offen) { const { art } = l.offen; entfernen(state, l); weiter(state, l, art); danach(state, rl); }
    if (!l.div[0].g) gruppen(state, l);
    while (l.tag < L.SPIELTAGE) { spieltag(state, l); danach(state, rl); }
    if (!l.div[0].baum) baum(state, l);
    while (l.ko < 4) { runde(state, l); danach(state, rl); }
  }
  function neueSaison(state, rl) {
    const l = rl.liga;
    if (!l || l.season === state.season) return;
    naechsteLiga(state, rl, heuteTeil(state));
    l.heute = state.currentDate;
  }
  // Whoever has gone up or down, and the new draw. The days of l.heute go on.
  function naechsteLiga(state, rl, teil) {
    const l = rl.liga, alt = l.div, i = meine(state, l), d = alt[i], mein = state.userTeamId;
    if (d && d.baum) {
      const g = L.gruppeVon(d, mein), letzte = [3, 2, 1, 0].find((r) => L.koPartie(d, mein, r)), m = letzte === 3 && L.koPartie(d, mein, 3);
      l.historie = [...l.historie, { season: l.season, teil: l.teil, div: i, platz: L.ordnen(d.g[g], d.tab).indexOf(mein) + 1, runde: letzte ?? null, meister: !!m && (m[0] === mein) === (m[2] > m[3]) }].slice(-20);
    }
    const welt = L.welt(state), auf = (x) => (x.baum ? x.baum[2].flatMap((p) => [p[0], p[1]]) : []), ab = (x) => (x.baum ? x.g.map((g) => L.ordnen(g, x.tab).at(-1)) : []);
    saison(state, l, teil, welt.length ? L.neuEinteilen(alt.map((x) => ({ c: x.c, hoch: auf(x), runter: ab(x) })), welt) : alt.map((x) => x.c));
    belegen(state, l);
  }

  const aktionen = {
    // The player has seen a draw ('los1', 'los2') or that the league was already running ('neu').
    'liga-gesehen'(state, rl, { was }) {
      const l = rl.liga;
      if (!l || !['los1', 'los2', 'neu'].includes(was)) return false;
      if (was === 'neu') l.neu = 0; else l.gesehen[was] = true;
      return true;
    },
  };
  const zustaendig = (state, rl, fx) => {
    const o = rl.liga && rl.liga.offen;
    return o && o.id === fx.rlhu ? { geheim: true, titel: LIGA.toUpperCase(), fertig: () => ergebnis(state, rl, fx), aus: () => aufgeben(state, rl, fx) } : null;
  };

  return { tag, clubWechsel, abschliessen, neueSaison, umstellen, vonSelbst, aktionen, zustaendig };
}

module.exports = { erstelle };
