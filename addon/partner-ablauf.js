'use strict';
// Partners in the hub's main process: offers, signatures, counting, paying, ending. The rules are in partner.js.
// Everything is in rl.partner. Money is only touched after the entry has been changed, so nothing is ever paid twice.
// "letztes" is the line above the contracts: a text key with raw values (m money, n number, date), the window translates it.

// sp is the relationship with the brands (sponsoren-ablauf.js), it hears about money, new contracts and how they end.
function erstelle({ R, P, MARKEN, engine, post, satz, t, log, sp }) {
  const ANGEBOTE = 3; // open at the same time, per side
  const WOCHE = 0.4; // chance of a new offer on a Monday
  const seite = () => ({ plaetze: [null, null, null], angebote: [], pause: {}, letztes: null });
  const ich = (state) => R.spieler(state, state.userPlayerId);
  const club = (state) => R.meinClub(state);
  const name = (k) => MARKEN[k].n;
  const wurf = (state, ...teile) => R.zufall([state.startDate, 'partner', ...teile].join('|'));
  const versuch = (was, f) => { try { return f(); } catch (e) { log(`Partners, ${was}: ${e.stack}`); return false; } };
  const merke = (rl, s, tag, text, werte = {}) => { rl.partner[s].letztes = { tag, text, werte }; };
  const ruhe = (rl, s, k, tag, tage) => { rl.partner[s].pause[k] = R.plusTage(tag, tage); };

  // ---- Results ----
  const rlcs = (f) => f.played && f.eventId != null && f.duelId == null && f.wcId == null && !f.kickoff;
  const zeilen = (f, seiteDer) => (f.games || []).flatMap((g) => g[seiteDer] || []).filter(Boolean);
  // One series from the view of the player (by the lines, at any club) and of a club.
  function serie(f, spielerId, clubId) {
    const daheim = zeilen(f, 'homeLines').some((z) => z.id === spielerId), gast = !daheim && zeilen(f, 'awayLines').some((z) => z.id === spielerId);
    const meine = zeilen(f, daheim ? 'homeLines' : 'awayLines').filter((z) => z.id === spielerId), summe = (was) => meine.reduce((n, z) => n + (z[was] || 0), 0);
    const heim = f.homeWins > f.awayWins, dabei = daheim || gast;
    return {
      dabei, club: dabei ? (daheim ? f.homeId : f.awayId) : null, sieg: dabei && heim === daheim, clubDabei: f.homeId === clubId || f.awayId === clubId,
      clubsieg: f.homeId === clubId ? heim : f.awayId === clubId && !heim, gegner: zeilen(f, daheim ? 'awayLines' : 'homeLines').map((z) => z.id),
      tore: summe('goals'), vorlagen: summe('assists'), paraden: summe('saves'),
    };
  }
  // What a finished tournament says about the recent form: { ich: {…} | null, club: {…} | null }
  function auswertung(e, fixtures, spielerId, clubId) {
    const alle = fixtures.filter((f) => rlcs(f) && f.eventId === e.id).map((f) => serie(f, spielerId, clubId)), meine = alle.filter((x) => x.dabei), eigene = alle.filter((x) => x.clubDabei);
    const summe = (liste, was) => liste.reduce((n, x) => n + Number(x[was]), 0);
    return {
      ich: meine.length ? { siege: summe(meine, 'sieg'), tore: summe(meine, 'tore'), vorlagen: summe(meine, 'vorlagen'), paraden: summe(meine, 'paraden'), platz: P.platzVon(e, meine[0].club) } : null,
      club: eigene.length || P.platzVon(e, clubId) ? { siege: summe(eigene, 'clubsieg'), platz: P.platzVon(e, clubId) } : null,
    };
  }
  // Counts everything that has been played up to this day, each series and each tournament once.
  function ergebnisse(state, rl, tag) {
    const pt = rl.partner, z = pt.zaehler;
    for (const f of state.fixtures || []) {
      if (!rlcs(f) || f.date > tag || pt.serien.includes(f.id)) continue;
      const x = serie(f, state.userPlayerId, state.userTeamId);
      if (!x.dabei && !x.clubDabei) continue;
      pt.serien.push(f.id);
      z.clubsiege += x.clubsieg ? 1 : 0;
      if (!x.dabei) continue;
      z.siege += x.sieg ? 1 : 0;
      z.tore += x.tore;
      z.vorlagen += x.vorlagen;
      z.paraden += x.paraden;
      if (x.sieg && R.istRivale(rl, x.gegner)) z.rivale++;
    }
    for (const e of state.events || []) {
      if (!P.fertig(e) || pt.fertig.includes(e.id)) continue;
      pt.fertig = [...pt.fertig, e.id].slice(-60);
      const a = auswertung(e, state.fixtures || [], state.userPlayerId, state.userTeamId);
      for (const s of ['ich', 'club']) if (a[s]) pt.form[s] = [...pt.form[s], a[s]].slice(-4);
      if (a.ich || a.club) pt.turniere = [...pt.turniere, { id: e.id, von: e.startDate, platz: (a.club || a.ich).platz, clubId: state.userTeamId, dabei: !!a.ich }].slice(-20);
    }
  }
  const zaehle = (rl, was, n = 1) => { rl.partner.zaehler[was] += n; };

  // ---- Beginning ----
  function formBisher(state) {
    const form = { ich: [], club: [] };
    const saisons = [...(state.seasonHistory || []).filter((h) => h && h.season < state.season), state];
    for (const h of saisons) {
      for (const e of [...(h.events || [])].filter((x) => P.fertig(x) && x.startDate).sort((a, b) => a.startDate.localeCompare(b.startDate))) {
        const a = auswertung(e, h.fixtures || [], state.userPlayerId, state.userTeamId);
        for (const s of ['ich', 'club']) if (a[s]) form[s].push(a[s]);
      }
    }
    return { ich: form.ich.slice(-4), club: form.club.slice(-4) };
  }
  function anlegen(state, rl) {
    const tag = state.currentDate;
    rl.partner = {
      heute: tag, monat: P.monat(tag), ich: seite(), club: { ...seite(), empf: null },
      zaehler: { siege: 0, clubsiege: 0, tore: 0, vorlagen: 0, paraden: 0, rivale: 0, shows: rl.shows.length, scrims: rl.plan.filter((e) => e.art === 'scrim' && e.st === 'played').length },
      form: formBisher(state), turniere: [], fertig: (state.events || []).filter(P.fertig).map((e) => e.id), serien: (state.fixtures || []).filter(rlcs).map((f) => f.id),
    };
    if (!club(state)) return;
    for (const s of ['ich', 'club']) {
      for (let i = 0; i < ANGEBOTE; i++) {
        const alle = P.kandidaten(state, rl, s, tag), haupt = i === 0 ? alle.filter((k) => MARKEN[k].h) : [];
        neuesAngebot(state, rl, s, tag, haupt.length ? haupt : alle, `erste${i}`);
      }
      if (rl.partner[s].angebote.length) merke(rl, s, tag, s === 'ich' ? 'The first brands are getting in touch.' : 'These partners pay into the club funds. {name} uses the money for new players.', { name: trainer(state) });
    }
  }
  const trainer = (state) => ((club(state) || {}).manager || {}).name || t('The coach');
  function neuesAngebot(state, rl, s, tag, auswahl, wofuer) {
    if (!auswahl.length) return null;
    const k = auswahl[Math.floor(wurf(state, 'marke', s, tag, wofuer) * auswahl.length)], o = P.angebot(state, rl, k, tag);
    rl.partner[s].angebote.push(o);
    return o;
  }

  // ---- Money ----
  function zahlen(state, s, betrag, k) {
    if (s === 'ich') { if (state.wallet) state.wallet.balance += betrag; sp.verdient(state, state.rlhu || {}, betrag); return; }
    const c = club(state);
    if (!c) return;
    c.budget = (c.budget || 0) + betrag;
    if (engine.pushLedger) engine.pushLedger(state, 'sponsor', betrag, name(k));
  }
  const laufende = (rl, s) => rl.partner[s].plaetze.filter((v) => v && v.st === 'laeuft');
  function monatsgeld(state, rl, tag) {
    rl.partner.monat = P.monat(tag);
    for (const s of ['ich', 'club']) {
      let summe = 0;
      for (const v of laufende(rl, s)) {
        versuch('monthly pay', () => {
          if (v.raten <= 0) return;
          v.raten--;
          summe += v.lohn;
          zahlen(state, s, v.lohn, v.k);
        });
      }
      if (summe) merke(rl, s, tag, s === 'ich' ? '{m} from your partners arrived on {date}.' : '{m} from partners went to the club on {date}.', { m: summe, date: tag });
    }
    // The raffle does not help with goals that are about followers.
    if (laufende(rl, 'ich').some((v) => v.v === 'verlosung' && v.ende >= tag) || ((rl.sponsor || {}).botschafter || []).some((b) => b.v === 'verlosung')) {
      const p = ich(state), neu = 500 + Math.round((p.followers || 0) * 0.003);
      p.followers = (p.followers || 0) + neu;
      for (const v of laufende(rl, 'ich')) if (v.ziel.g === 'follower') v.start += neu;
    }
  }

  // ---- Contracts ----
  const vertrag = (state, rl, s, o, stufe, r, tag) => ({ k: o.k, v: o.v, seit: tag, ende: o.ende, lohn: o.lohn, raten: P.raten(tag, o.ende), stufe, ziel: o.ziele[stufe], sicher: o.sicher, start: P.startwert(state, rl, s, o.ziele[stufe].g), r, st: 'laeuft' });
  const mehr = (lohn) => Math.max(lohn + 100, Math.round(lohn * P.MEHR / 100) * 100);
  const verlaengerung = (state, rl, v, tag) => ({ ...P.angebot(state, rl, v.k, tag), bis: R.plusTage(tag, P.FRIST), lohn: mehr(v.lohn) });
  function unterschreiben(state, rl, s, o, stufe, tag) {
    const x = rl.partner[s], i = P.freierPlatz(rl, o.k);
    x.plaetze[i] = vertrag(state, rl, s, o, stufe, 0, tag);
    x.angebote = x.angebote.filter((a) => a !== o);
    if (s === 'ich') sp.neuerVertrag(state, rl, x.plaetze[i], tag);
    return i;
  }
  function verlaengern(state, rl, s, i, stufe, tag) {
    const v = rl.partner[s].plaetze[i];
    rl.partner[s].plaetze[i] = vertrag(state, rl, s, v.neu, stufe, v.r + 1, tag);
    if (s === 'ich') sp.neuerVertrag(state, rl, rl.partner[s].plaetze[i], tag);
  }
  // true: one of the player's contracts has ended
  function beenden(state, rl, s, v, tag) {
    const n = name(v.k), verein = (club(state) || {}).name || '', meins = s === 'ich', bis = R.plusTage(tag, P.FRIST);
    if (P.ohneTurnier(state, rl, v)) {
      Object.assign(v, { st: 'ohne', bis, neu: verlaengerung(state, rl, v, tag) });
      merke(rl, s, tag, 'The contract with {name} ended without a tournament, so there is no result.', { name: n });
      if (meins) post(state, satz('The contract with {name} is over', { name: n }), satz('You played no tournament in that time, so there is no result. They would like to stay. You can answer under Sponsors in the agency.'));
      return meins;
    }
    v.ziel = P.zielJetzt(state, rl, v);
    const stand = P.stand(state, rl, s, v);
    if (stand < v.ziel.n) {
      Object.assign(v, { st: 'verfehlt', bis, neu: null, erreicht: stand });
      ruhe(rl, s, v.k, tag, P.PAUSE.verfehlt);
      if (meins) sp.punkte(state, rl, v.k, 'verfehlt');
      merke(rl, s, tag, '{name} does not continue. There is no bonus, the monthly pay stays.', { name: n });
      if (meins) post(state, satz('{name} does not continue', { name: n }), satz('You missed the goal, so there is no bonus. You keep the monthly pay, and the place is free again.'));
      else post(state, satz('{club} misses the goal of {name}', { club: verein, name: n }), satz('There is no bonus. The place is free again.'));
      return meins;
    }
    const betrag = P.bonus(v), weiter = v.r < P.VERLAENGERN;
    Object.assign(v, { st: 'geschafft', bis, neu: weiter ? verlaengerung(state, rl, v, tag) : null, erreicht: stand });
    if (!weiter) ruhe(rl, s, v.k, tag, P.PAUSE.nein);
    zahlen(state, s, betrag, v.k);
    if (meins) sp.punkte(state, rl, v.k, 'ziel');
    merke(rl, s, tag, 'Goal of {name} reached, {m} bonus.', { name: n, m: betrag });
    if (meins) post(state, satz('Goal reached: {m} from {name}', { name: n, m: betrag }), weiter ? satz('They would like to stay and pay more. You can answer under Sponsors in the agency within 14 days.') : satz('That was the last extension. The place is free again.'));
    else post(state, satz('{club} reaches the goal of {name}', { club: verein, name: n }), satz('The bonus of {m} goes to the club.', { m: betrag }));
    return meins;
  }

  // ---- One day ----
  // true: the player should have a look
  function tag(state, rl, heute) {
    const pt = rl.partner, montag = R.montag(heute) === heute;
    let neu = false;
    // Each day once. After a gap or the first opening the days before do not count.
    if (heute <= pt.heute) return false;
    pt.heute = heute;
    const schritt = (was, f) => { if (versuch(was, f)) neu = true; };
    schritt('absence', () => {
      const a = (ich(state) || {}).absence;
      if (R.fehlt(a, heute) && !a.media) for (const v of laufende(rl, 'ich')) v.ende = R.plusTage(v.ende, 1);
    });
    if (P.monat(heute) > pt.monat) schritt('pay', () => { monatsgeld(state, rl, heute); });
    for (const s of ['ich', 'club']) {
      const x = pt[s];
      for (const v of [...x.plaetze]) if (v && v.st === 'laeuft' && v.ende < heute) schritt('end of a contract', () => beenden(state, rl, s, v, heute));
      // An extension nobody answered, or a result that has been shown long enough.
      schritt('old contracts', () => {
        x.plaetze = x.plaetze.map((v) => {
          if (!v || v.st === 'laeuft' || v.bis >= heute) return v;
          if (v.neu) ruhe(rl, s, v.k, heute, P.PAUSE.nein);
          return null;
        });
      });
      schritt('open offers', () => {
        for (const o of [...x.angebote, ...x.plaetze.filter((v) => v && v.neu).map((v) => v.neu)]) Object.assign(o, { sicher: P.sichere(state, heute, o.ende), ziele: P.ziele(state, rl, o.k, heute, o.ende) });
        for (const o of x.angebote) if (o.bis < heute) ruhe(rl, s, o.k, heute, P.PAUSE.nein);
        x.angebote = x.angebote.filter((o) => o.bis >= heute);
        if (x.empf && !x.angebote.some((o) => o.k === x.empf)) x.empf = null;
      });
    }
    if (!montag || !club(state)) return neu;
    schritt('coach', () => { trainerWoche(state, rl, heute); });
    for (const s of ['ich', 'club']) {
      schritt('new offer', () => {
        if (pt[s].angebote.length >= ANGEBOTE || wurf(state, 'woche', s, heute) >= (s === 'ich' ? Math.min(0.9, WOCHE * (((rl.sponsor || {}).berater || {}).bids || 1)) : WOCHE)) return false;
        const o = neuesAngebot(state, rl, s, heute, P.kandidaten(state, rl, s, heute), 'woche');
        if (!o) return false;
        const werte = { name: name(o.k), club: (club(state) || {}).name, m: o.lohn };
        merke(rl, s, heute, s === 'ich' ? '{name} would like to be your partner.' : '{name} would like to be a partner of the club.', { name: werte.name });
        if (s === 'ich') post(state, satz('{name} would like to be your partner', werte), satz('They pay {m} a month. You can find the offer under Sponsors in the agency.', werte));
        else post(state, satz('{name} would like to be a partner of {club}', werte), satz('You can recommend them to your coach under Sponsors in the agency.'));
        return s === 'ich';
      });
    }
    return neu;
  }
  // The coach extends by himself and signs one new partner a week. He always promises "normal".
  function trainerWoche(state, rl, heute) {
    const x = rl.partner.club, verein = (club(state) || {}).name;
    x.plaetze.forEach((v, i) => {
      if (!v || !v.neu) return;
      verlaengern(state, rl, 'club', i, 1, heute);
      merke(rl, 'club', heute, '{name} stays and now pays {m} a month.', { name: name(v.k), m: x.plaetze[i].lohn });
    });
    const o = P.trainerWahl(state, rl, heute);
    if (!o) return;
    const empfohlen = o.k === x.empf;
    unterschreiben(state, rl, 'club', o, 1, heute);
    if (empfohlen) x.empf = null;
    merke(rl, 'club', heute, empfohlen ? '{coach} follows your recommendation: {name} is a partner now.' : '{coach} signs with {name}.', { coach: trainer(state), name: name(o.k) });
    post(state, satz('{name} is now a partner of {club}', { name: name(o.k), club: verein }), satz('{m} a month go to the club.', { m: o.lohn }));
  }

  // ---- Special cases ----
  const clubWechsel = (_, rl) => { rl.partner.club = { ...seite(), empf: null }; rl.partner.form.club = []; };
  // The add-on was gone for more than a month: all dates move by the gap, nothing is paid for that time.
  function luecke(state, rl, tage) {
    if (tage <= 31) return;
    const pt = rl.partner, plus = (o, ...felder) => { for (const f of felder) if (o && o[f]) o[f] = R.plusTage(o[f], tage); };
    Object.assign(pt, { heute: R.plusTage(state.currentDate, -1), monat: P.monat(state.currentDate) });
    for (const s of ['ich', 'club']) {
      for (const v of pt[s].plaetze.filter(Boolean)) { plus(v, 'ende', 'bis'); plus(v.neu, 'tag', 'bis', 'ende'); }
      for (const o of pt[s].angebote) plus(o, 'tag', 'bis', 'ende');
      plus(pt[s].pause, ...Object.keys(pt[s].pause));
    }
  }

  // ---- What the player does ----
  const stufeOk = (stufe) => [0, 1, 2].includes(stufe);
  const aktionen = {
    'p-ja'(state, rl, { k, stufe }) {
      const heute = state.currentDate, o = rl.partner.ich.angebote.find((a) => a.k === k);
      if (!o || !stufeOk(stufe) || o.bis < heute || o.ende <= heute || P.freierPlatz(rl, k) == null) return false;
      ergebnisse(state, rl, heute);
      unterschreiben(state, rl, 'ich', o, stufe, heute);
      merke(rl, 'ich', heute, '{name} is your partner now. The first money comes on the 1st.', { name: name(k) });
      return true;
    },
    'p-nein'(state, rl, { k }) {
      const x = rl.partner.ich;
      if (!x.angebote.some((a) => a.k === k)) return false;
      x.angebote = x.angebote.filter((a) => a.k !== k);
      ruhe(rl, 'ich', k, state.currentDate, P.PAUSE.nein);
      merke(rl, 'ich', state.currentDate, 'You have turned down {name}. That costs nothing, but they will not ask again for two months.', { name: name(k) });
      return true;
    },
    'p-weiter'(state, rl, { platz, stufe }) {
      const heute = state.currentDate, v = rl.partner.ich.plaetze[platz];
      if (!v || !v.neu || !stufeOk(stufe) || v.bis < heute) return false;
      ergebnisse(state, rl, heute);
      verlaengern(state, rl, 'ich', platz, stufe, heute);
      merke(rl, 'ich', heute, '{name} stays and now pays {m} a month.', { name: name(v.k), m: v.neu.lohn });
      return true;
    },
    'p-ende'(state, rl, { platz }) {
      const x = rl.partner.ich, v = x.plaetze[platz], heute = state.currentDate;
      if (!v) return false;
      x.plaetze[platz] = null;
      if (v.st === 'laeuft') { ruhe(rl, 'ich', v.k, heute, P.PAUSE.verfehlt); sp.punkte(state, rl, v.k, 'ende'); sp.vertragWeg(state, rl, v.k); merke(rl, 'ich', heute, 'You have ended the contract with {name}. No bonus, and they will not be back for half a year.', { name: name(v.k) }); return true; }
      if (v.neu) ruhe(rl, 'ich', v.k, heute, P.PAUSE.nein);
      merke(rl, 'ich', heute, 'The place of {name} is free again.', { name: name(v.k) });
      return true;
    },
    'p-empf'(state, rl, { k }) {
      const x = rl.partner.club;
      if (k !== null && !x.angebote.some((o) => o.k === k)) return false;
      x.empf = k;
      merke(rl, 'club', state.currentDate, k ? 'You recommend {name}. {coach} decides on Monday.' : 'You recommend nobody at the moment.', k ? { name: name(k), coach: trainer(state) } : {});
      return true;
    },
  };

  return { anlegen, ergebnisse, tag, clubWechsel, zaehle, luecke, aktionen };
}

module.exports = { erstelle };
