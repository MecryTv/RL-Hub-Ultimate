'use strict';
// All rules for partners of the player ('ich') and of the club. No side effects, no language.
// Runs in the main process (partner-ablauf.js) and in the hub window (partner-fenster.js). R are the rules of regeln.js.
// Everything that depends on a day gets it as an argument: while several days are caught up, the hub is already further.
module.exports = (R, MARKEN) => {
  const FAKTOR = { ich: [3, 7], club: [1.5, 4] }; // small and main place, times the root of the followers
  const STUFEN = [{ quote: 0.5, bonus: 1 }, { quote: 0.7, bonus: 2 }, { quote: 0.9, bonus: 4 }]; // safe, normal, bold
  const FRIST = 14; // days an offer or an extension is open
  const PAUSE = { nein: 60, verfehlt: 180 }; // days until the brand asks again
  const VERLAENGERN = 3;
  const MEHR = 1.15;
  const VERTRAUEN = 50;
  const SIEGE_MAX = 3.5; // per tournament
  const STANDARD = { siege: 1.5, tore: 5, vorlagen: 2, paraden: 3, platz: 9 };
  const TURNIERZIELE = Object.keys(STANDARD);
  const ZIELE = [...TURNIERZIELE, 'follower', 'shows', 'rivale', 'scrims'];
  // Places for safe, normal and bold, by the average place so far: [top, how often].
  const PLATZ = [[2, [[2, 1], [1, 1], [1, 2]]], [4, [[4, 1], [2, 1], [1, 1]]], [8, [[8, 1], [4, 1], [2, 1]]], [Infinity, [[16, 1], [8, 1], [4, 1]]]];

  const summe = (liste) => liste.reduce((a, b) => a + b, 0);
  const ich = (state) => R.spieler(state, state.userPlayerId) || {};
  const marke = (k) => MARKEN[k];
  const monate = (k) => (marke(k).h ? 6 : 3);
  const plaetzeVon = (k) => (marke(k).h ? [0] : [1, 2]);
  const kaderFollower = (state) => summe((state.players || []).filter((p) => p.teamId === state.userTeamId && !p.retired).map((p) => p.followers || 0));

  // ---- Days and money ----
  const monat = (tag) => tag.slice(0, 7);
  const monatsNr = (tag) => Number(tag.slice(0, 4)) * 12 + Number(tag.slice(5, 7)) - 1;
  const vertragsende = (tag, dauer) => new Date(Date.UTC(Number(tag.slice(0, 4)), Number(tag.slice(5, 7)) + dauer, 0, 12)).toISOString().slice(0, 10);
  // How many firsts of a month are still to come.
  const raten = (tag, ende) => Math.max(0, monatsNr(ende) - monatsNr(tag));
  function lohn(state, k, rl) {
    const m = marke(k), follower = m.s === 'ich' ? ich(state).followers || 0 : kaderFollower(state);
    return Math.max(200, Math.round(Math.sqrt(follower) * FAKTOR[m.s][m.h] * m.z * (1 + R.MEHR[R.stufe(rl, k)]) / 100) * 100) * (state.economy === 'real' ? 1 : 30);
  }
  const bonus = (v) => v.lohn * STUFEN[v.stufe].bonus;

  // ---- Tournaments ----
  const fertig = (e) => e.stage === 'done';
  const dabei = (e, clubId) => Array.isArray(e.field) && e.field.includes(clubId);
  const platzVon = (e, clubId) => ((e.standings || []).find((z) => z.teamId === clubId) || {}).placement || null;
  const nachStart = (a, b) => String(a.startDate).localeCompare(String(b.startDate));
  // Only 16 clubs play an Open. Whoever was in the last one can count on the next.
  function imOpen(state) {
    const opens = [...(state.seasonHistory || []).flatMap((h) => h.events || []), ...(state.events || [])].filter((e) => e.kind === 'open' && e.startDate && Array.isArray(e.field)).sort(nachStart);
    const eigene = opens.filter((e) => e.regionId == null || e.regionId === (R.meinClub(state) || {}).region);
    return eigene.length > 0 && dabei(eigene[eigene.length - 1], state.userTeamId);
  }
  // Tournaments that start after "tag", are over by "ende" and that the club is certain to play.
  function sichere(state, tag, ende) {
    const offen = (state.events || []).filter((e) => e.startDate > tag && (e.endDate || e.startDate) <= ende && !fertig(e));
    const open = offen.some((e) => e.kind === 'open' && !Array.isArray(e.field)) && imOpen(state);
    return offen.filter((e) => (Array.isArray(e.field) ? dabei(e, state.userTeamId) : open && e.kind === 'open')).length;
  }

  // ---- What a brand looks for: [how much there is, how much it takes] ----
  const diese = (state, art) => (state.events || []).filter((e) => fertig(e) && (!art || e.kind === art));
  const bester = (state) => Math.min(Infinity, ...diese(state).map((e) => platzVon(e, state.userTeamId)).filter(Boolean));
  function weltrang(state) {
    const punkte = (state.ranking || {})[state.userTeamId];
    return punkte == null ? Infinity : 1 + (state.teams || []).filter((c) => ((state.ranking || {})[c.id] || 0) > punkte).length;
  }
  const WUNSCH = {
    follower: (s, rl, n) => [ich(s).followers || 0, n],
    wertung: (s, rl, n) => [ich(s).rating || 0, n],
    titel: (s) => [diese(s).filter((e) => platzVon(e, s.userTeamId) === 1).length, 1],
    mvp: (s) => [(ich(s).awards || []).filter((a) => a.kind === 'mvp' && a.season === s.season).length, 1],
    major: (s) => [(s.events || []).filter((e) => e.kind === 'major' && dabei(e, s.userTeamId)).length, 1],
    top: (s, rl, n) => [bester(s) <= n ? 1 : 0, 1],
    rival: (s, rl, n) => [rl.rivalenListe.length ? R.rivalitaet(rl, rl.rivalenListe) : 0, n],
    shows: (s, rl, n) => [rl.partner.zaehler.shows, n],
    scrims: (s, rl, n) => [rl.partner.zaehler.scrims, n],
    camp: (s, rl) => [rl.camps || 0, 1],
    region: (s, rl, id) => {
      const meine = (R.meinClub(s) || {}).region;
      return [(id === 'rest' ? meine && !['eu', 'na', 'sam'].includes(meine) : meine === id) ? ich(s).followers || 0 : 0, 10000];
    },
    kader: (s, rl, n) => [kaderFollower(s), n],
    welt: (s, rl, n) => [weltrang(s) <= n ? 1 : 0, 1],
    nichts: () => [1, 1],
  };
  const interesse = (state, rl, k) => WUNSCH[marke(k).sucht[0]](state, rl, marke(k).sucht[1]);
  const will = (state, rl, k) => { const [hat, braucht] = interesse(state, rl, k); return hat >= braucht; };

  // ---- Goals ----
  const form = (rl, seite, was) => {
    const werte = rl.partner.form[seite].map((x) => x[was]).filter((x) => x != null);
    const schnitt = werte.length ? summe(werte) / werte.length : STANDARD[was];
    return was === 'siege' ? Math.min(SIEGE_MAX, schnitt) : schnitt;
  };
  // Two digits are enough: 41,000 new followers, 120 in a young career.
  const gerundet = (n) => { const s = 10 ** Math.max(1, Math.floor(Math.log10(Math.max(1, n))) - 1); return Math.round(n / s) * s; };
  function ziele(state, rl, k, tag, ende) {
    const m = marke(k), dauer = monate(k), n = sichere(state, tag, ende);
    const g = TURNIERZIELE.includes(m.g) && n < 2 ? { ich: 'follower', club: 'scrims' }[m.s] : m.g;
    let zuvor = 0;
    return STUFEN.map(({ quote }, stufe) => {
      if (g === 'platz') { const [top, mal] = PLATZ.find(([bis]) => form(rl, m.s, 'platz') <= bis)[1][stufe]; return { g, n: mal, top }; }
      if (g === 'follower') return { g, n: Math.max(10 * (stufe + 1), gerundet((ich(state).followers || 0) * dauer * (stufe + 2) / 100)) };
      if (g === 'shows') return { g, n: (stufe + 2) * dauer / 3 };
      if (g === 'rivale') return { g, n: stufe + 1 };
      if (g === 'scrims') return { g, n: [4, 6, 9][stufe] * dauer / 3 };
      // Small numbers round to the same goal, but a higher bonus has to ask for more.
      zuvor = Math.max(zuvor + 1, Math.floor(form(rl, m.s, g) * n * quote));
      return { g, n: zuvor };
    });
  }
  // How far a contract is. Counters only ever go up, "start" is where this one began.
  function stand(state, rl, seite, v) {
    const { g, top } = v.ziel, { zaehler, turniere } = rl.partner;
    if (g === 'platz') return turniere.filter((x) => x.von > v.seit && x.platz && x.platz <= top && (seite === 'club' || x.dabei)).length;
    if (g === 'follower') return Math.max(0, (ich(state).followers || 0) - v.start);
    return Math.max(0, zaehler[g === 'siege' && seite === 'club' ? 'clubsiege' : g] - v.start);
  }
  const startwert = (state, rl, seite, g) => (g === 'platz' ? 0 : g === 'follower' ? ich(state).followers || 0 : rl.partner.zaehler[g === 'siege' && seite === 'club' ? 'clubsiege' : g]);
  // Tournaments of this contract that have been played or are still certain.
  const moeglich = (state, rl, v) => Math.min(v.sicher, rl.partner.turniere.filter((x) => x.von > v.seit && x.von <= v.ende).length + sichere(state, v.seit, v.ende));
  // If the club plays fewer tournaments than expected, the goal shrinks in the same proportion.
  function zielJetzt(state, rl, v) {
    if (!TURNIERZIELE.includes(v.ziel.g) || !v.sicher) return v.ziel;
    return { ...v.ziel, n: Math.max(1, Math.floor(v.ziel.n * moeglich(state, rl, v) / v.sicher)) };
  }
  const ohneTurnier = (state, rl, v) => TURNIERZIELE.includes(v.ziel.g) && v.sicher > 0 && moeglich(state, rl, v) === 0;

  // ---- Places and offers ----
  // A place is free if nobody is there, or if a finished contract is only still shown.
  const platzFrei = (v) => !v || (v.st !== 'laeuft' && !v.neu);
  const freiAb = (v, tag) => (platzFrei(v) ? tag : R.plusTage(v.st === 'laeuft' ? v.ende : v.bis, 1));
  const freierPlatz = (rl, k) => plaetzeVon(k).find((i) => platzFrei(rl.partner[marke(k).s].plaetze[i])) ?? null;
  function kandidaten(state, rl, seite, tag) {
    const x = rl.partner[seite], laufend = x.plaetze.filter((v) => v && !platzFrei(v));
    // What stays through an ambassador is nothing new from anybody else.
    const bleibt = (k) => seite === 'ich' && ((rl.sponsor || {}).botschafter || []).some((b) => b.v === marke(k).v && b.k !== k);
    const marken = new Set([...laufend, ...x.angebote].map((v) => v.k)), vorteile = new Set([...laufend, ...x.angebote].map((v) => v.v));
    // A brand of the hub only asks whoever has worked for it several times.
    return Object.keys(MARKEN).filter((k) => marke(k).s === seite && !(marke(k).hub && R.stufe(rl, k) < 2) && !marken.has(k) && !vorteile.has(marke(k).v) && !bleibt(k) && !(x.pause[k] > tag)
      && plaetzeVon(k).some((i) => R.tageBis(tag, freiAb(x.plaetze[i], tag)) <= 30) && will(state, rl, k));
  }
  function angebot(state, rl, k, tag) {
    const ende = vertragsende(tag, monate(k)), frei = plaetzeVon(k).map((i) => freiAb(rl.partner[marke(k).s].plaetze[i], tag)).sort()[0];
    return { k, v: marke(k).v, tag, bis: R.plusTage(frei > tag ? frei : tag, FRIST), ende, lohn: lohn(state, k, rl), sicher: sichere(state, tag, ende), ziele: ziele(state, rl, k, tag, ende) };
  }
  // The coach signs for the club: what the player has recommended, otherwise whoever pays best.
  function trainerWahl(state, rl, tag) {
    const { angebote, empf } = rl.partner.club, moegliche = angebote.filter((o) => o.tag < tag && freierPlatz(rl, o.k) != null);
    return ((state.trust || 0) >= VERTRAUEN && moegliche.find((o) => o.k === empf)) || [...moegliche].sort((a, b) => b.lohn - a.lohn)[0] || null;
  }
  // The red number: offers and extensions the player can answer.
  const offen = (rl) => (rl.partner ? rl.partner.ich.angebote.length + rl.partner.ich.plaetze.filter((v) => v && v.neu).length : 0);

  return {
    STUFEN, FRIST, PAUSE, VERLAENGERN, MEHR, VERTRAUEN, ZIELE, TURNIERZIELE, WUENSCHE: Object.keys(WUNSCH),
    monat, monate, plaetzeVon, vertragsende, raten, lohn, bonus, fertig, dabei, platzVon, sichere, interesse, will, form, ziele, stand, startwert, zielJetzt, ohneTurnier,
    platzFrei, freierPlatz, kandidaten, angebot, trainerWahl, offen,
  };
};
