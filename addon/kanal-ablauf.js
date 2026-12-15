'use strict';
// The own staff and the video channel in the hub's main process: wages, editing, uploading, booking, posts. The rules are in kanal.js.
// Everything is in rl.kanal and rl.team. Money is only touched after the entry has been changed, so nothing is ever booked twice.
// "letztes" is the last event: a text key with raw values (m money, n number, date), the window translates it.

// tweet(state, text) posts in the name of the player, hype(state, rl, e, was) does one of the actions before a showmatch.
function erstelle({ R, K, LEUTE, POSTS, post, satz, t, tweet, hype, log }) {
  const VIDEOS = 40; // in the save
  const BENUTZT = 60; // tournaments that have been looked at
  const FRECH = 0.5; // points with the strongest rival, per week
  const name = (r, stufe) => LEUTE[r][stufe].n;
  const konto = (state) => (state.wallet ? state.wallet.balance : 0);
  const geldDazu = (state, n) => { if (state.wallet) state.wallet.balance += n; };
  const versuch = (was, f) => { try { return f(); } catch (e) { log(`Channel, ${was}: ${e.stack}`); return false; } };
  const merke = (rl, tag, text, werte = {}) => { rl.kanal.letztes = { tag, text, werte }; };

  // Every tournament that is already over. None of them becomes a video any more.
  const vorbei = (state) => K.turniere(state).map(K.kennung).slice(-BENUTZT);
  // Only adds what is missing.
  function anlegen(state, rl) {
    const tag = state.currentDate;
    rl.kanal ??= { abos: 0, videos: [], stapel: [], naechste: 1, benutzt: vorbei(state), showBis: null, erster: true, summe: { videos: 0, auf: 0 }, einnahmen: { monat: K.monat(tag), geld: 0 }, letztes: null };
    rl.team ??= { heute: tag, monat: K.monat(tag), leute: Object.fromEntries(K.ROLLEN.map((r) => [r, null])), ton: 'respekt', ziel: { event: null, clubs: [] }, pause: false, post: null };
  }

  // ---- Wages ----
  // On the first day of a new month, and on every day of a break: pays everybody or nobody. true: the team has just started a break
  function zahltag(state, rl, tag) {
    const { team } = rl;
    if (K.monat(tag) <= team.monat && !team.pause) return false;
    team.monat = K.monat(tag);
    const summe = K.gehaelter(state, rl);
    if (konto(state) >= summe) {
      team.pause = false;
      if (!summe) return false;
      geldDazu(state, -summe);
      merke(rl, tag, '{m} in wages went out on {date}.', { m: summe, date: tag });
      return false;
    }
    if (team.pause) return false;
    team.pause = true;
    merke(rl, tag, 'There was not enough money for the wages on {date}. Your team takes a break.', { date: tag });
    post(state, satz('Your team takes a break'), satz('The wages are {m} a month, and you do not have that much. Nothing was paid. As soon as you can pay one month, everybody continues.', { m: summe }));
    return true;
  }

  // ---- Material ----
  // The editor works on one video at a time.
  function weiterSchneiden(rl, tag) {
    const { stapel } = rl.kanal, p = K.person(rl, 'cutter'), e = stapel.find((x) => x.st === 'wartet');
    if (!p || !e || stapel.some((x) => x.st === 'schnitt')) return;
    Object.assign(e, { st: 'schnitt', fertig: R.plusTage(tag, p.tage) });
    merke(rl, tag, '{name} is editing the video about {event}.', { name: p.n, event: e.stoff.name });
  }
  function aufnehmen(rl, stoff, tag) {
    const k = rl.kanal;
    k.stapel.push({ id: k.naechste++, stoff, st: 'wartet', fertig: null, bis: null });
    weiterSchneiden(rl, tag);
    const wartend = k.stapel.filter((x) => x.st === 'wartet');
    if (wartend.length <= K.WARTEN) return;
    const schwach = wartend.reduce((a, b) => (b.stoff.punkte < a.stoff.punkte ? b : a));
    k.stapel = k.stapel.filter((x) => x !== schwach);
  }
  // Looks at every tournament once. "tag" is the day that is over.
  function sammeln(state, rl, tag) {
    const k = rl.kanal, neu = K.turniere(state).filter((e) => !k.benutzt.includes(K.kennung(e)));
    if (!neu.length) return;
    k.benutzt = [...k.benutzt, ...neu.map(K.kennung)].slice(-BENUTZT);
    if (!K.person(rl, 'cutter')) return;
    for (const e of neu) versuch('tournament', () => { const stoff = K.ausTurnier(state, state, e); if (stoff) aufnehmen(rl, stoff, tag); });
  }
  // A showmatch that has just been played. Only one in 30 days becomes a video.
  function show(state, rl, e, fx) {
    const k = rl.kanal, stoff = K.person(rl, 'cutter') && !(k.showBis > fx.date) && K.stoff(state, [fx], { art: 'show', name: `${e.von || R.GASTGEBER} Showmatch`, modus: e.gegner.length });
    if (!stoff) return;
    k.showBis = R.plusTage(fx.date, K.SHOW_PAUSE);
    aufnehmen(rl, stoff, fx.date);
  }

  // ---- Online ----
  // What has come in up to this day and is not booked yet.
  function buchen(state, rl, v, tag) {
    const k = rl.kanal, vorher = K.bisher(v), tage = Math.min(K.TAGE, R.tageBis(v.hoch, tag) + 1);
    if (tage <= v.tage) return;
    v.tage = tage;
    const jetzt = K.bisher(v), neu = Object.fromEntries(Object.keys(jetzt).map((was) => [was, jetzt[was] - vorher[was]]));
    k.abos += neu.abo;
    k.summe.auf += neu.auf;
    if (k.einnahmen.monat !== K.monat(tag)) k.einnahmen = { monat: K.monat(tag), geld: 0 };
    k.einnahmen.geld += neu.geld;
    const ich = R.spieler(state, state.userPlayerId);
    ich.followers = (ich.followers || 0) + neu.fol;
    geldDazu(state, neu.geld);
  }
  function hochladen(state, rl, e, bild, tag) {
    const k = rl.kanal, v = K.video(state, rl, e.id, e.stoff, bild, tag);
    if (e.stoff.szene) k.szenen = [...(k.szenen || []), e.stoff.szene.key].slice(-60);
    k.stapel = k.stapel.filter((x) => x !== e);
    k.videos = [v, ...k.videos].slice(0, VIDEOS);
    k.summe.videos++;
    if (v.rivale) {
      rl.extra[v.rivale.id] = (rl.extra[v.rivale.id] || 0) + R.RIVALE_WORT;
      rl.rivalenListe = R.rivalenListe(state, rl);
    }
    buchen(state, rl, v, tag);
  }
  // true: a video is finished, so there is something to choose or to see
  function schnitt(state, rl, tag) {
    const e = rl.kanal.stapel.find((x) => x.st === 'schnitt'), event = e && e.stoff.name, designer = K.person(rl, 'thumb');
    if (!e || e.fertig > tag) { weiterSchneiden(rl, tag); return false; }
    if (designer) Object.assign(e, { st: 'wahl', bis: R.plusTage(tag, K.WAHL) }); else hochladen(state, rl, e, 'ehrlich', tag);
    weiterSchneiden(rl, tag);
    if (designer) {
      merke(rl, tag, 'The video about {event} is ready. Choose a picture.', { event });
      post(state, satz('Your video about {event} is ready', { event }), satz('{name} has made three pictures for it. Choose one under Socials, you have three days.', { name: designer.n }));
    } else {
      merke(rl, tag, 'The video about {event} is online, with a simple picture from the match.', { event });
      post(state, satz('Your video about {event} is online', { event }), satz('You can see how it is doing under Socials.'));
    }
    return true;
  }
  // Nobody has chosen in time, or there is no designer any more.
  function ohneWahl(state, rl, tag) {
    for (const e of rl.kanal.stapel.filter((x) => x.st === 'wahl' && (x.bis < tag || !K.person(rl, 'thumb')))) {
      hochladen(state, rl, e, 'ehrlich', tag);
      merke(rl, tag, 'You did not choose a picture, so the video about {event} is online with the honest one.', { event: e.stoff.name });
    }
  }

  // ---- Social media manager ----
  const wochenstart = (state, rl, tag) => {
    const p = K.person(rl, 'social'), ich = R.spieler(state, state.userPlayerId);
    if (p && R.montag(tag) === tag) ich.followers = (ich.followers || 0) + Math.round((ich.followers || 0) * p.fol / 400);
  };
  // The end of a day, before the date changes: the player has had all day and always comes first. At most one post a day, the hub punishes a second one.
  function abend(state, rl) {
    const heute = state.currentDate, montag = R.montag(heute), { team } = rl;
    if (!K.person(rl, 'social') || ((state.social || {}).mine || []).some((p) => p.date === heute)) return;
    const neu = rl.kanal.videos.find((v) => v.hoch === heute);
    if (neu) {
      const [text, werte] = K.titel(neu.stoff, neu.art, neu.rivale);
      tweet(state, t('New video: {title}', { title: t(text, werte) }));
    } else {
      const shows = rl.plan.filter((e) => e.art === 'show' && e.st === 'accepted' && e.tag > heute), frei = !shows.some((e) => Object.values(e.aktionen).includes(heute));
      for (const e of frei ? shows.sort((a, b) => a.tag.localeCompare(b.tag)) : []) {
        const was = ['ank', 'clip', 'wort'].slice(0, team.leute.social + 1).find((w) => !e.aktionen[w]);
        if (was) { hype(state, rl, e, was); return; }
      }
      if (team.post === montag || heute < R.plusTage(montag, 2)) return;
      const auswahl = POSTS[team.ton];
      tweet(state, t(auswahl[Math.floor(R.tageBis('2020-01-06', montag) / 7) % auswahl.length]));
    }
    if (team.post === montag) return;
    team.post = montag;
    const [id] = rl.rivalenListe;
    if (team.ton !== 'frech' || id == null) return;
    rl.zoff[id] = Math.min(R.ZOFF_MAX, (rl.zoff[id] || 0) + FRECH);
    rl.rivalenListe = R.rivalenListe(state, rl);
  }

  // ---- Analyst ----
  // Fills free places with the strongest clubs of the group, until the first day of the tournament.
  function vorbereiten(state, rl, tag) {
    const p = K.person(rl, 'analyst'), g = R.gruppe(state), { ziel } = rl.team;
    if (!p || !g || tag > g.event.startDate) return;
    const schon = ziel.event === g.event.id ? ziel.clubs : [];
    const stark = g.clubs.filter((id) => !schon.includes(id)).sort((a, b) => R.staerke(state, b) - R.staerke(state, a) || a - b);
    rl.team.ziel = { event: g.event.id, clubs: [...schon, ...stark.slice(0, Math.max(0, p.gegner - schon.length))] };
  }

  // ---- One day ----
  // true: the player should have a look
  function tag(state, rl, heute) {
    const { team } = rl;
    // Each day once. After a gap the days before do not count.
    if (heute <= team.heute) return false;
    team.heute = heute;
    let neu = false;
    const schritt = (was, f) => { if (versuch(was, f)) neu = true; };
    schritt('payday', () => zahltag(state, rl, heute));
    laufende(state, rl, heute);
    // During a break nothing else happens, so the dates of what is not online yet move on.
    if (team.pause) { verschieben(rl, 1); return neu; }
    schritt('editor', () => schnitt(state, rl, heute));
    schritt('pictures', () => ohneWahl(state, rl, heute));
    schritt('manager', () => wochenstart(state, rl, heute));
    schritt('analyst', () => vorbereiten(state, rl, heute));
    return neu;
  }

  const laufende = (state, rl, tag) => { for (const v of rl.kanal.videos) if (v.tage < K.TAGE) versuch('running video', () => buchen(state, rl, v, tag)); };
  const verschieben = (rl, tage) => { for (const e of rl.kanal.stapel) for (const was of ['fertig', 'bis']) if (e[was]) e[was] = R.plusTage(e[was], tage); };

  // ---- Special cases ----
  // The staff belongs to the player and stays, only the opponents are others now.
  const clubWechsel = (_, rl) => { rl.team.ziel = { event: null, clubs: [] }; };
  // The hub jumps to the preseason: running videos go on, choosing and editing wait for the player.
  // The payday of a month in between comes on the next day, when the hub has booked its own income.
  function sprung(state, rl) {
    const { team } = rl;
    verschieben(rl, Math.max(0, R.tageBis(team.heute, state.currentDate)));
    while (team.heute < state.currentDate) {
      team.heute = R.plusTage(team.heute, 1);
      laufende(state, rl, team.heute);
      versuch('manager', () => wochenstart(state, rl, team.heute));
    }
  }
  // The add-on was gone for more than a month: nothing is paid for that time.
  function luecke(state, rl) {
    if (R.tageBis(rl.team.heute, state.currentDate) <= 31) return;
    Object.assign(rl.team, { heute: R.plusTage(state.currentDate, -1), monat: K.monat(state.currentDate) });
    for (const v of rl.kanal.videos) v.tage = K.TAGE;
    Object.assign(rl.kanal, { stapel: [], benutzt: vorbei(state) });
  }

  // ---- What the player does. true, false (not possible anymore) or the reason ----
  const aktionen = {
    // "Next": the editor turns this recorded game into the next video, with its best scene.
    'k-szene'(state, rl, { key }) {
      const e = state.rlhu.replays && state.rlhu.replays.spiele[key], k = rl.kanal, n = Number(String(key).split('-')[1]);
      if (!e || !e.fx || !e.spiel || !n || !K.person(rl, 'cutter') || rl.team.pause || (k.szenen || []).includes(key)) return false;
      if (k.stapel.some((x) => x.stoff && x.stoff.szene && x.stoff.szene.key === key)) return false;
      if (k.stapel.some((x) => x.stoff && x.stoff.wunsch && x.st !== 'wahl')) return 'Your editor is already working on a scene.';
      // The match itself may be gone from the hub's list, the entry has a copy (replays.js festhalten).
      const zeilen = (wir) => e.spiel.zeilen.filter((z) => z.wir === wir).map((z) => ({ id: z.id, name: z.name, goals: z.goals, assists: z.assists, saves: z.saves, shots: z.shots, points: z.points }));
      const f = { id: e.fx.id, date: e.fx.date, homeId: e.fx.wir, awayId: e.fx.gegner, stage: e.fx.stage, bestOf: e.fx.bestOf, games: Array.from({ length: n }, (_, i) => (i === n - 1 ? { homeLines: zeilen(true), awayLines: zeilen(false), homeGoals: e.spiel.tore[0], awayGoals: e.spiel.tore[1] } : {})) };
      const NAMEN = { league: 'Ultimate League', mans: 'Mans', scrim: 'Scrim', showmatch: 'Showmatch' };
      const stoff = K.stoff(state, [f], { art: 'rlcs', name: e.fx.event || NAMEN[e.fx.stage] || 'RLCS', modus: 3 });
      if (!stoff || !stoff.szene) return false;
      stoff.wunsch = true;
      aufnehmen(rl, stoff, state.currentDate);
      return true;
    },
    'k-nimm'(state, rl, { rolle, stufe }) {
      const { team } = rl, heute = state.currentDate;
      if (!K.ROLLEN.includes(rolle) || ![0, 1, 2].includes(stufe) || team.leute[rolle] === stufe || !K.frei(state, stufe)) return false;
      // Only if a day has not been caught up yet. Otherwise the new one would be paid twice for this month.
      zahltag(state, rl, heute);
      if (team.pause) return false;
      const preis = K.restlohn(state, rolle, stufe, heute);
      if (konto(state) < preis) return 'You do not have enough money for that.';
      team.leute[rolle] = stufe;
      geldDazu(state, -preis);
      merke(rl, heute, '{name} is on your team now. You paid {m} for the rest of the month.', { name: name(rolle, stufe), m: preis });
      if (rolle === 'analyst') vorbereiten(state, rl, heute);
      const erster = rolle === 'cutter' && rl.kanal.erster && K.ersterStoff(state, heute);
      if (rolle === 'cutter') rl.kanal.erster = false;
      if (erster) {
        rl.kanal.benutzt = [...new Set([...rl.kanal.benutzt, erster.id])].slice(-BENUTZT);
        aufnehmen(rl, erster.stoff, heute);
        merke(rl, heute, '{name} starts right away with the video about {event}. You paid {m} for the rest of the month.', { name: name(rolle, stufe), event: erster.stoff.name, m: preis });
      }
      return true;
    },
    'k-weg'(state, rl, { rolle }) {
      const { team } = rl, heute = state.currentDate;
      if (!K.ROLLEN.includes(rolle) || team.leute[rolle] == null) return false;
      merke(rl, heute, '{name} is no longer on your team. There are no more wages to pay.', { name: name(rolle, team.leute[rolle]) });
      team.leute[rolle] = null;
      if (rolle === 'cutter') rl.kanal.stapel = [];
      if (team.pause) zahltag(state, rl, heute);
      return true;
    },
    'k-hoch'(state, rl, { id, bild }) {
      const e = rl.kanal.stapel.find((x) => x.id === id && x.st === 'wahl');
      if (!e || rl.team.pause || !Object.hasOwn(K.ARTEN, bild) || (bild === 'rival' && !K.rivale(state, rl))) return false;
      hochladen(state, rl, e, bild, state.currentDate);
      merke(rl, state.currentDate, 'The video about {event} is online. The first views are already there.', { event: e.stoff.name });
      return true;
    },
    'k-ton'(state, rl, { ton }) {
      if (!['respekt', 'frech'].includes(ton)) return false;
      rl.team.ton = ton;
      return true;
    },
    'k-ziel'(state, rl, { clubs }) {
      const p = K.person(rl, 'analyst'), g = R.gruppe(state);
      if (!p || !g || state.currentDate >= g.event.startDate || !Array.isArray(clubs) || clubs.length !== Math.min(p.gegner, g.clubs.length) || new Set(clubs).size !== clubs.length || !clubs.every((id) => g.clubs.includes(id))) return false;
      rl.team.ziel = { event: g.event.id, clubs: [...clubs] };
      return true;
    },
  };

  return { anlegen, sammeln, show, tag, abend, clubWechsel, sprung, luecke, aktionen };
}

module.exports = { erstelle };
