'use strict';
// All rules of the Ultimate League. No side effects besides the tables they are given, no language.
// Runs in the main process (liga-ablauf.js) and in the hub window (liga-fenster.js). R are the rules of regeln.js.
// A club is { id, s: strength, p: its best three as { id, s } }. A row of a table is [played, won, lost, points, games, goals, form], the last two counted as won minus lost.
module.exports = (R) => {
  const DIVISION = 32, MINDESTENS = 16, GRUPPEN = 4, GROESSE = 8, SPIELTAGE = 14, WEITER = 4;
  const RUNDEN = ['Round of 16', 'Quarterfinal', 'Semifinal', 'Final'], SIEGE = [3, 3, 3, 4]; // games to win
  const PUNKTE = { 0: [3, 0], 1: [3, 0], 2: [2, 1] }; // by the games of the loser
  const XP = { sieg: 100, niederlage: 50 }, ABSTIMMUNG = 4;
  const ANTEIL = [1, 0.5, 0.3, 0.2, 0.1], PRAEMIE = { meister: 15000, finalist: 8000, einzel: 2000 }; // by division
  // The text in the game is always English, like all titles in Rocket League. feld: column of the statistics.
  const TITEL = {
    meister: { text: 'CHAMPION' }, finalist: { text: 'FINALIST' }, mvp: { text: 'MVP', feld: 4 }, tore: { text: 'TOP SCORER', feld: 1 }, vorlagen: { text: 'PLAYMAKER', feld: 2 }, paraden: { text: 'GOLDEN GLOVE', feld: 3 }, ungeschlagen: { text: 'UNBEATEN' },
  };
  const titelText = (k, div, jahr) => `${div ? `DIVISION ${div + 1}` : 'ULTIMATE LEAGUE'} ${jahr} ${TITEL[k].text}`;
  const praemie = (k, div) => Math.round((PRAEMIE[k] || PRAEMIE.einzel) * (ANTEIL[div] ?? ANTEIL.at(-1)));

  const summe = (liste) => liste.reduce((a, b) => a + b, 0);
  const mische = (liste, zufall) => { const a = liste.slice(); for (let i = a.length - 1; i > 0; i--) { const k = Math.floor(zufall() * (i + 1)); [a[i], a[k]] = [a[k], a[i]]; } return a; };
  const nachStaerke = (clubs) => clubs.slice().sort((a, b) => b.s - a.s || a.id - b.id);

  // ---- Clubs and divisions ----
  // Every club of the world that has three players.
  function welt(state) {
    const kader = new Map();
    for (const p of state.players || []) if (!p.retired && p.teamId >= 0) (kader.get(p.teamId) || kader.set(p.teamId, []).get(p.teamId)).push({ id: p.id, s: p.rating + (p.form || 0) });
    return (state.teams || []).filter((c) => !c.national && c.region && (kader.get(c.id) || []).length >= 3).map((c) => {
      const p = kader.get(c.id).sort((a, b) => b.s - a.s || a.id - b.id).slice(0, 3);
      return { id: c.id, s: summe(p.map((x) => x.s)) / 3, p };
    });
  }
  // By strength into divisions of 32, a rest of less than 16 joins the last one. Only for the first season, later there is promotion and relegation.
  function einteilen(clubs) {
    const l = nachStaerke(clubs), n = Math.max(1, Math.floor(l.length / DIVISION) + (l.length % DIVISION >= MINDESTENS ? 1 : 0));
    return Array.from({ length: n }, (_, i) => l.slice(i * DIVISION, i === n - 1 ? undefined : (i + 1) * DIVISION).map((c) => c.id));
  }
  // alt: [{ c: ids, hoch: ids, runter: ids }] of the last season, clubs: the world of today. Whoever is gone is replaced by the strongest new club, else by the best of the division below.
  function neuEinteilen(alt, clubs) {
    const da = new Map(clubs.map((c) => [c.id, c])), bleibt = alt.map((d, i) => d.c.filter((id) => !(i > 0 && d.hoch.includes(id)) && !(i < alt.length - 1 && d.runter.includes(id))));
    const div = bleibt.map((c, i) => [...c, ...(alt[i + 1] ? alt[i + 1].hoch : []), ...(i > 0 ? alt[i - 1].runter : [])].filter((id) => da.has(id)));
    const drin = new Set(div.flat()), neu = nachStaerke(clubs.filter((c) => !drin.has(c.id))).map((c) => c.id), beste = (ids) => nachStaerke(ids.map((id) => da.get(id)))[0].id;
    for (let i = 0; i < div.length - 1; i++) while (div[i].length < DIVISION && (neu.length || div[i + 1].length)) { const id = neu.length ? neu.shift() : beste(div[i + 1]); if (div[i + 1].includes(id)) div[i + 1].splice(div[i + 1].indexOf(id), 1); div[i].push(id); }
    div[div.length - 1].push(...neu);
    const letzte = nachStaerke(div.pop().map((id) => da.get(id))).map((c) => c.id);
    if (letzte.length >= DIVISION + MINDESTENS) div.push(letzte.slice(0, DIVISION), letzte.slice(DIVISION)); else if (letzte.length >= MINDESTENS || !div.length) div.push(letzte); else div[div.length - 1].push(...letzte);
    return div;
  }

  // ---- Draws ----
  // Pots of four by strength, every group gets one club of every pot. folge: the order of the draw as [club, group].
  function gruppenLosen(clubs, zufall) {
    const l = nachStaerke(clubs).map((c) => c.id), g = Array.from({ length: GRUPPEN }, () => []), folge = [];
    for (let t = 0; t * GRUPPEN < l.length; t++) mische(l.slice(t * GRUPPEN, (t + 1) * GRUPPEN), zufall).forEach((id, i) => { g[i].push(id); folge.push([id, i]); });
    return { g, folge };
  }
  // plaetze: the clubs of each group in order. Winners get a fourth, seconds a third, never from the same group. Every quarter of the tree has one winner and one second.
  function baumLosen(plaetze, zufall) {
    for (;;) {
      const [w, z, d, l] = [0, 1, 2, 3].map((p) => mische(plaetze.map((g, i) => ({ id: g[p], g: i })), zufall));
      if (w.some((x, i) => x.g === l[i].g) || z.some((x, i) => x.g === d[i].g)) continue;
      return w.flatMap((x, i) => [[x.id, l[i].id], [z[i].id, d[i].id]]);
    }
  }
  // Everybody against everybody by the circle method, the second half with sides changed. A group with more than eight clubs only plays one round.
  function spielplan(n) {
    const r = Array.from({ length: n + (n % 2) }, (_, i) => (i < n ? i : null)), tage = [];
    for (let t = 0; t < r.length - 1; t++) {
      const tag = [];
      for (let i = 0; i < r.length / 2; i++) {
        const a = r[i], b = r[r.length - 1 - i];
        if (a != null && b != null) tag.push((t % 2) ^ (i > 0 && i % 2) ? [b, a] : [a, b]);
      }
      tage.push(tag);
      r.splice(1, 0, r.pop());
    }
    return n > GROESSE ? tage : [...tage, ...tage.map((tag) => tag.map(([a, b]) => [b, a]))];
  }

  // ---- Dates ----
  // turniere: from regeln.js. Only Wednesdays away from every tournament, the knockout before the Worlds. null: no league in this season.
  function termine(turniere) {
    const welten = turniere.find((x) => x.art === 'worlds'), erster = turniere.find((x) => x.art === 'open'), plus = R.plusTage, wochentag = (d) => new Date(`${d}T12:00Z`).getUTCDay();
    if (!welten || !erster || welten.von <= erster.bis) return null;
    const frei = (d) => !turniere.some((x) => d >= plus(x.von, -2) && d <= plus(x.bis, 1)) && !(d.slice(5) >= '12-20' || d.slice(5) <= '01-02');
    const zurueck = (d, w) => { do d = plus(d, -1); while (d > erster.bis && (wochentag(d) !== w || !frei(d))); return d; };
    const finale = zurueck(plus(welten.von, -7), 6), halb = zurueck(plus(finale, -3), 3), viertel = zurueck(plus(halb, -3), 3), achtel = zurueck(plus(viertel, -3), 3), los2 = zurueck(achtel, 6), mi = [];
    for (let d = plus(erster.bis, 1); d < los2; d = plus(d, 1)) if (wochentag(d) === 3 && frei(d)) mi.push(d);
    return mi.length < SPIELTAGE ? null : { los1: plus(erster.von, -3), tage: Array.from({ length: SPIELTAGE }, (_, i) => mi[Math.round((i * (mi.length - 1)) / (SPIELTAGE - 1))]), los2, ko: [achtel, viertel, halb, finale] };
  }

  // ---- A match the others play ----
  // Fitted to 2,300 games of the hub's own engine: 4 points more win 65 % of the games, 8 74 %, 12 81 %, 16 95 %.
  const spielchance = (d) => 1 / (1 + 10 ** (-d / 17));
  const tore = (s) => Math.max(0.35, 0.54 + (s - 56) * 0.042); // of one player in one game
  const poisson = (l, zufall) => { const g = Math.exp(-l); let k = 0, p = 1; do { k++; p *= zufall(); } while (p > g); return k - 1; };
  const note = (z) => z[1] + z[2] * 0.6 + z[3] * 0.35; // for the best player
  // The result: { a, b, sa, sb, ta, tb, z: { player: [games, goals, assists, saves] }, mvp }.
  function partie(a, b, zufall, siege = 3) {
    const p = spielchance(a.s - b.s + (zufall() + zufall() - 1) * 5), e = { a: a.id, b: b.id, sa: 0, sb: 0, ta: 0, tb: 0, z: {}, mvp: null };
    for (const x of [...a.p, ...b.p]) e.z[x.id] = [0, 0, 0, 0];
    while (e.sa < siege && e.sb < siege) {
      const wer = zufall() < p ? 0 : 1, teams = [a, b];
      let t = [0, 0], zeilen = [[], []];
      for (let i = 0; i < 30 && t[wer] <= t[1 - wer]; i++) {
        zeilen = teams.map((c, k) => c.p.map((x) => poisson(tore(x.s) * (k === wer ? 1.25 : 0.8), zufall)));
        t = zeilen.map(summe);
      }
      if (t[wer] <= t[1 - wer]) { const mehr = t[1 - wer] - t[wer] + 1; if (zeilen[wer].length) zeilen[wer][0] += mehr; t[wer] += mehr; }
      e.ta += t[0];
      e.tb += t[1];
      e[wer ? 'sb' : 'sa']++;
      teams.forEach((c, k) => {
        c.p.forEach((x, i) => { const z = e.z[x.id]; z[0]++; z[1] += zeilen[k][i]; z[3] += poisson(1.55, zufall); });
        if (c.p.length) for (let i = 0; i < t[k]; i++) if (zufall() < 0.66) e.z[c.p[Math.floor(zufall() * c.p.length)].id][2]++;
      });
    }
    const besten = (e.sa > e.sb ? a : b).p.slice().sort((x, y) => note(e.z[y.id]) - note(e.z[x.id]) || x.id - y.id);
    e.mvp = besten.length ? besten[0].id : null;
    return e;
  }
  // The chance to win a whole series, for the page.
  function serienchance(d, siege = 3) {
    const p = spielchance(d);
    const weg = (a, b) => (a === siege ? 1 : b === siege ? 0 : p * weg(a + 1, b) + (1 - p) * weg(a, b + 1));
    return weg(0, 0);
  }

  // ---- Table ----
  const neueZeile = () => [0, 0, 0, 0, 0, 0, []];
  function eintragen(tab, e) {
    const [gut, schlecht] = PUNKTE[Math.min(e.sa, e.sb)];
    for (const [id, wir, sie, t] of [[e.a, e.sa, e.sb, e.ta - e.tb], [e.b, e.sb, e.sa, e.tb - e.ta]]) {
      const z = tab[id], sieg = wir > sie;
      z[0]++;
      z[sieg ? 1 : 2]++;
      z[3] += sieg ? gut : schlecht;
      z[4] += wir - sie;
      z[5] += t;
      z[6] = [...z[6], sieg ? 1 : 0].slice(-5);
    }
  }
  const ordnen = (ids, tab) => ids.slice().sort((a, b) => tab[b][3] - tab[a][3] || tab[b][4] - tab[a][4] || tab[b][5] - tab[a][5] || a - b);
  // The leaders of a statistic, ties go to the player with fewer games. st: { player: [games, goals, assists, saves, best player] }
  const beste = (st, feld) => Object.keys(st).map(Number).filter((id) => st[id][feld] > 0).sort((a, b) => st[b][feld] - st[a][feld] || st[a][0] - st[b][0] || a - b);

  // ---- Where a club is ----
  const divisionVon = (liga, clubId) => liga.div.findIndex((d) => d.c.includes(clubId));
  const gruppeVon = (d, clubId) => (d && d.g ? d.g.findIndex((g) => g.includes(clubId)) : -1);
  // The opponent on a matchday of the group stage, null if there is none.
  function gegnerAm(d, clubId, k) {
    const g = d && d.g && d.g[gruppeVon(d, clubId)], i = g ? g.indexOf(clubId) : -1, m = g && (spielplan(g.length)[k] || []).find((x) => x.includes(i));
    return m ? g[m[0] === i ? m[1] : m[0]] : null;
  }
  const koPartie = (d, clubId, r) => (d && d.baum && d.baum[r] ? d.baum[r].find((m) => m[0] === clubId || m[1] === clubId) || null : null);

  return {
    DIVISION, MINDESTENS, GRUPPEN, GROESSE, SPIELTAGE, WEITER, RUNDEN, SIEGE, PUNKTE, XP, ABSTIMMUNG, TITEL, titelText, praemie,
    welt, nachStaerke, einteilen, neuEinteilen, gruppenLosen, baumLosen, spielplan, termine, partie, serienchance, neueZeile, eintragen, ordnen, beste, divisionVon, gruppeVon, gegnerAm, koPartie,
  };
};
