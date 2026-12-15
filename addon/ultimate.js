'use strict';
// Scrims and showmatches in the hub's main process. Everything of our own is in state.rlhu, the rules are in regeln.js.
// An accepted date becomes a Kick Off match in state.fixtures: the hub shows it in the calendar, launches, counts and simulates it.
// The tab talks to us through the hub's "set-day-note" call, with the day 'rlhu'. The hub saves afterwards and returns fresh data.
const R = require('./regeln.js');
const { MARKEN } = require('./marken.js');
const P = require('./partner.js')(R, MARKEN);
const M = require('./mans.js')(R);
const L = require('./liga.js')(R);
const Sp = require('./sponsoren.js')(R, MARKEN);
const { erstelle } = require('./partner-ablauf.js');
const { LEUTE, POSTS } = require('./leute.js');
const K = require('./kanal.js')(R, LEUTE);
const kanalAblauf = require('./kanal-ablauf.js');
const PK = require('./presse.js')(R);

const ENGINE = ['advance', 'nextUserSeries', 'startNextSeason', 'setDayNote', 'applyUserResult', 'simulateFixture', 'simulateNextGame', 'forfeitUserSeries', 'talkBoostFor', 'userSideId', 'grantXp', 'postTweet', 'pushNews', 'handleFor'];
const BLEIBT = 50; // ended entries
const VORGESCHICHTE = 12; // weeks the ranking has already been running
const XP_STREAM = 50;
const XP_WOCHE = 100; // from a partner
// What the hub changes in the players of a series. These matches are not supposed to touch any of it.
const FELDER = ['intl', 'duels', 'season', 'form', 'formLossCarry', 'followers', 'strengthProgress', 'rating', 'ratingExact', 'potential', 'morale', 'benchedRun'];
const begrenzt = (n) => Math.max(0, Math.min(100, n));
const OHNE_CAMP = () => ({ camp: null, campBonus: { rest: 0, events: [] }, campEnde: null, camps: 0 });

function aktivieren({ engine, talk, kickoffCalls, scorebug, rcon, bilder, i18n, worte, version, sichern, replays, log, dev = false }) {
  const noetig = [['engine', engine, ENGINE], ['talk', talk, ['boostFor']], ['kickoffCalls', kickoffCalls, ['learn', 'isLearned']], ['scorebug', scorebug, ['specFor']], ['i18n', i18n, ['getLanguage']]];
  for (const [teil, modul, namen] of noetig) for (const name of namen) if (!modul || typeof modul[name] !== 'function') throw new Error(`${teil}.${name} is missing in this hub version`);
  const alt = Object.fromEntries(ENGINE.map((name) => [name, engine[name]]));

  // ---- Language ----
  const t = (text, werte = {}) => ((worte[text] || {})[i18n.getLanguage()] || text).replace(/\{(\w+)\}/g, (_, k) => werte[k] ?? '');
  const ort = () => (i18n.localeOf ? i18n.localeOf(i18n.getLanguage()) : 'en');
  const datum = (tag) => new Intl.DateTimeFormat(ort(), { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${tag}T12:00Z`));
  const zahl = (n) => new Intl.NumberFormat(ort()).format(n);
  const geld = (n) => `$${zahl(n)}`;
  const name = (state, e) => (e.art === 'scrim' ? (R.club(state, e.gegner) || {}).name : e.gegner.map((id) => (R.spieler(state, id) || {}).name).join(' & ')) || '?';

  // ---- Messages ----
  // A message keeps its sentences as text keys with raw values (m money, date, numbers), in m.rlhu next to the finished text.
  const satz = (text, werte) => ({ text, werte });
  const monatsname = (monat) => new Intl.DateTimeFormat(ort(), { month: 'long', timeZone: 'UTC' }).format(new Date(`${monat}-01T12:00Z`));
  const roh = (k, wert) => (k === 'm' ? geld(wert) : k === 'date' ? datum(wert) : k === 'month' ? monatsname(wert) : typeof wert === 'number' ? zahl(wert) : wert);
  const sprich = (saetze) => saetze.map(({ text, werte }) => t(text, Object.fromEntries(Object.entries(werte || {}).map(([k, wert]) => [k, roh(k, wert)])))).join(' ');
  const gemerkt = new WeakMap(); // career => finished text => its sentences
  function unsereTexte(state) {
    if (!gemerkt.has(state)) gemerkt.set(state, new Map([...(state.inbox || []), ...(state.news || [])].filter((m) => m && m.rlhu).flatMap((m) => Object.entries(m.rlhu).map(([feld, saetze]) => [m[feld], saetze]))));
    return gemerkt.get(state);
  }
  function nachricht(state, felder) {
    const fertig = Object.fromEntries(Object.entries(felder).map(([feld, saetze]) => [feld, sprich(saetze)]));
    for (const feld of Object.keys(felder)) unsereTexte(state).set(fertig[feld], felder[feld]);
    return { ...fertig, rlhu: felder };
  }
  // The hub shows stored texts through this function. It puts its own sentences into the current language, in ours it would only change single words.
  const { localize } = i18n;
  if (typeof localize === 'function') i18n.localize = function (text, ...rest) {
    // An error here would stop the whole hub window.
    try { const saetze = echt && unsereTexte(echt).get(text); if (saetze) return sprich(saetze); } catch { /* the hub's way then */ }
    return localize.call(this, text, ...rest);
  };
  function post(state, titel, ...saetze) {
    (state.inbox ||= []).push({ id: state.nextId++, date: state.currentDate, unread: true, resolved: false, type: 'news', ...nachricht(state, { title: [titel], body: saetze.filter(Boolean) }) });
    if (state.inbox.length > 120) state.inbox.splice(0, state.inbox.length - 120);
  }

  // ---- The career the hub is working with right now ----
  let echt = null;
  // Each career once, as soon as the hub works with it: recordings of the plugin that are still waiting.
  const gesammelt = new WeakSet();
  const merke = (state) => {
    if (state && state.players) echt = state;
    if (replays && state && state.rlhu && !gesammelt.has(state)) { gesammelt.add(state); try { replays.einsammeln(state); } catch (e) { log(`Ultimate, replays: ${e.message}`); } }
    return state;
  };
  // There is a copy of the career from before our first write under each hub version, and before our data changes its form.
  // Without one we leave the career alone.
  const ohneKopie = new WeakSet();
  function gesichert(state) {
    if (state.rlhu && state.rlhu.hub === version && state.rlhu.kopie === R.STAND) return true;
    if (ohneKopie.has(state)) return false;
    try { sichern(state); } catch (e) { ohneKopie.add(state); log(`Ultimate, backup: ${e.message}`); return false; }
    if (state.rlhu) Object.assign(state.rlhu, { hub: version, kopie: R.STAND });
    return true;
  }
  const aktiv = (state) => !!(state && state.rlhu && !state.kickoff && gesichert(state));
  const ich = (state) => R.spieler(state, state.userPlayerId);
  const stamm = (state) => (R.aufstellung(state, state.currentDate) || []).filter((id) => id !== state.userPlayerId);
  const eintrag = (state, id) => state.rlhu.plan.find((e) => e.id === id) || null;
  const partie = (state, e) => state.fixtures.find((f) => f.rlhu === e.id) || null;
  // Which part of ours a match belongs to, null if it is one of the hub's. geheim: nobody writes about it, titel: above the score in the game,
  // fertig: books the result (with what "vorher" has worked out), aus: the match has been given up.
  function zustaendig(state, fx) {
    if (!fx || fx.rlhu == null || !aktiv(state)) return null;
    const e = eintrag(state, fx.rlhu);
    if (!e) return mans.zustaendig(state, state.rlhu, fx) || liga.zustaendig(state, state.rlhu, fx);
    return {
      geheim: e.art === 'scrim' || !!e.test, titel: e.test ? 'TEST MATCH' : e.art === 'scrim' ? 'SCRIM' : `${e.von || R.GASTGEBER} SHOWMATCH`.toUpperCase(),
      // The tab has promised these numbers. The match changes the followers they are based on.
      vorher: () => e.art === 'show' && !e.test && { selbst: R.showErtrag(state, state.rlhu, e, true), simuliert: R.showErtrag(state, state.rlhu, e, false) },
      fertig: (ertrag) => werten(state, e, fx, ertrag), aus: () => { e.st = 'cancelled'; },
    };
  }

  // ---- Entries and their matches ----
  function aufstellen(state, e) {
    const mein = state.userTeamId;
    if (e.art === 'scrim') return { homeId: mein, awayId: e.gegner, teamSize: 3, lineups: { [mein]: R.aufstellung(state, e.tag), [e.gegner]: R.kader(state, e.gegner).filter((p) => R.verfuegbar(p, e.tag)).concat(R.kader(state, e.gegner)).map((p) => p.id).filter((id, i, a) => a.indexOf(id) === i).slice(0, 3) } };
    const sein = R.spieler(state, e.gegner[0]).teamId;
    return { homeId: mein, awayId: sein, teamSize: e.gegner.length, lineups: { [mein]: [state.userPlayerId, ...(e.partner == null ? [] : [e.partner])], [sein]: e.gegner.slice() } };
  }
  function zusagen(state, e) {
    if (e.art === 'show') e.basis = R.hypeStart(state.rlhu);
    e.st = 'accepted';
    neuePartie(state, { rlhu: e.id, ...(e.von && { von: e.von }), date: e.tag, bestOf: e.bo, stage: e.art === 'scrim' ? 'scrim' : 'showmatch', ...aufstellen(state, e) });
  }
  function neuePartie(state, felder) {
    const fx = { id: state.nextId++, kickoff: true, ...felder, played: false, overtime: false, userPlayed: false, homeWins: 0, awayWins: 0, homeGoals: 0, awayGoals: 0, games: [], scorerIds: [], assistIds: [], mvpId: -1 };
    state.fixtures.push(fx);
    return fx;
  }
  function streichen(state, e, grund) {
    const fx = partie(state, e);
    if (fx) state.fixtures.splice(state.fixtures.indexOf(fx), 1);
    e.st = 'cancelled';
    if (grund) e.grund = grund;
  }
  function absagen(state, e, grund) {
    streichen(state, e, grund);
    // Working for another brand on that day was my own decision.
    if (grund === 'away' && e.marke && ((ich(state) || {}).absence || {}).media) sponsoren.abgesagt(state, state.rlhu, e.marke);
    post(state, satz(e.art === 'scrim' ? 'Scrim against {name} cancelled' : 'Showmatch against {name} cancelled', { name: name(state, e) }), satz(R.TEXT.weg[grund]));
  }

  // ---- Day by day ----
  function antworten(state, rl, e) {
    const a = R.antwort(state, rl, e), werte = { name: name(state, e), date: e.tag, n: e.bo };
    if (a.zu) {
      zusagen(state, e);
      post(state, satz(e.art === 'scrim' ? 'Scrim: {name} accepts' : 'Showmatch: {name} accepts', werte), satz('{date}, best of {n}. It is in your calendar.', werte));
      return;
    }
    Object.assign(e, { st: 'declined', grund: a.grund, ersatz: a.ersatz });
    post(state, satz(e.art === 'scrim' ? 'Scrim: {name} declines' : 'Showmatch: {name} declines', werte),
      satz(R.TEXT.grund[a.grund]), a.ersatz && satz('{date} would work. You can accept that under Ultimate.', { date: a.ersatz }));
  }
  // Whoever starts an RLCS series for the first time still has to find their place.
  function neueStarter(state, rl, tag) {
    for (const f of state.fixtures) {
      if (!f.played || f.date !== tag || f.eventId == null || f.kickoff || f.duelId != null || f.wcId != null) continue;
      const seite = f.homeId === state.userTeamId ? 'homeLines' : f.awayId === state.userTeamId ? 'awayLines' : null;
      for (const id of new Set(seite ? (f.games || []).flatMap((g) => (g[seite] || []).map((z) => z.id)) : [])) {
        if (id === state.userPlayerId || rl.bekannt.includes(id)) continue;
        rl.bekannt.push(id);
        if (!R.hat(rl, 'neu')) rl.abst = begrenzt(rl.abst - 15);
      }
    }
  }
  function woche(state, rl, montag) {
    const tage = [-7, -6, -5, -4, -3, -2, -1].map((n) => R.plusTage(montag, n));
    R.chemieWoche(rl, montag);
    const scrim = rl.plan.some((e) => e.art === 'scrim' && e.st === 'played' && tage.includes(e.tag));
    const camp = rl.camp && rl.camp.montag === tage[0];
    if (!scrim && !camp && !R.hat(rl, 'halten') && !(rl.seit > tage[0]) && !tage.some((tag) => R.sperre(state, tag))) rl.abst = begrenzt(rl.abst - 5);
    if (R.hat(rl, 'woche')) alt.grantXp(state, XP_WOCHE);
    if (!R.hat(rl, 'merken')) for (const w of Object.values(rl.wissen)) if (R.tageBis(w.zuletzt, montag) > 21) Object.assign(w, { wir: begrenzt(w.wir - 10), sie: begrenzt(w.sie - 10) });
    for (const id of Object.keys(rl.zoff)) if ((rl.zoff[id] *= R.ZOFF_WOCHE) < 0.3) delete rl.zoff[id];
    rl.rang = R.rangWoche(state, rl.rang, montag);
    rivalen(state, rl);
  }
  function rivalen(state, rl) {
    const alle = R.begegnungen(state, state.seasonHistory);
    Object.assign(rl, { rivalen: R.rivalenPunkte(alle), bilanz: R.bilanzen(alle) });
    rl.rivalenListe = R.rivalenListe(state, rl);
  }
  const vonHandle = (state) => (handle) => (state.players.find((p) => String(engine.handleFor(p.name)).toLowerCase() === handle) || {}).id;
  function posts(state, rl) {
    const { punkte, bis } = R.postPunkte(state, rl.postBis, vonHandle(state));
    rl.postBis = bis;
    for (const [id, n] of Object.entries(punkte)) {
      rl.zoff[id] = Math.min(R.ZOFF_MAX, (rl.zoff[id] || 0) + n);
      if (rl.zoff[id] < 0.3) delete rl.zoff[id];
    }
    if (Object.keys(punkte).length) rl.rivalenListe = R.rivalenListe(state, rl);
  }
  // The hub's own 2v2 events count for the chemistry too, once per series, with whoever played next to me.
  function duoImHub(state, rl, tag) {
    const zaehlt = (rl.chemieFx ||= []);
    for (const f of state.fixtures) {
      if (f.rlhu != null || !f.played || f.date !== tag || zaehlt.includes(f.id)) continue;
      const g = (f.games || [])[0], seite = g && ['homeLines', 'awayLines'].find((s) => (g[s] || []).some((z) => z && z.id === state.userPlayerId));
      if (!seite || g[seite].length !== 2) continue;
      const partner = g[seite].find((z) => z.id !== state.userPlayerId).id, [wir, sie] = seite === 'homeLines' ? [f.homeWins, f.awayWins] : [f.awayWins, f.homeWins];
      R.chemieNach(rl, partner, wir > sie, tag, R.CHEMIE.hub);
      zaehlt.push(f.id);
      if (zaehlt.length > 40) zaehlt.splice(0, zaehlt.length - 40);
    }
  }
  // ---- Press conference (W-0014) ----
  // After a series of mine: one at a time, at most one a week, open for three days.
  const presse = (rl) => (rl.presse ||= { offen: null, zuletzt: null, serie: 0, fx: [] });
  function presseNach(state, rl, { fx, gewonnen, gegner, finale, event, club, partner = null }) {
    const p = presse(rl), heute = state.currentDate;
    p.serie = gewonnen ? Math.max(0, p.serie) + 1 : Math.min(0, p.serie) - 1;
    if (p.offen || (p.zuletzt && R.plusTage(p.zuletzt, 7) > heute)) return;
    const rivale = gegner.find((id) => (rl.rivalenListe || []).includes(id)) ?? null;
    const vb = partner != null && ((rl.chemie || {})[partner] || {}).vb, zusammen = vb ? vb[0] + vb[1] : 0;
    const anlass = PK.anlass({ finale, rivale, gewonnen, serie: Math.abs(p.serie), duo: zusammen >= PK.DUO_AB });
    if (anlass) p.offen = { anlass, seit: heute, bis: R.plusTage(heute, 3), kontext: { fx, event, club, rivale, ...(anlass === 'duo' && { partner, n: zusammen }) }, antworten: [] };
  }
  function presseImHub(state, rl, tag) {
    const p = presse(rl);
    if (p.offen && p.offen.bis < state.currentDate) p.offen = null;
    const turniere = [...(state.events || []), ...((state.duels && state.duels.events) || [])];
    for (const f of state.fixtures) {
      if (f.rlhu != null || !f.played || f.date !== tag || p.fx.includes(f.id) || f.kickoff) continue;
      const g = (f.games || [])[0], seite = g && ['homeLines', 'awayLines'].find((s) => (g[s] || []).some((z) => z && z.id === state.userPlayerId));
      if (!seite) continue;
      p.fx = [...p.fx, f.id].slice(-40);
      const daheim = seite === 'homeLines', [wir, sie] = daheim ? [f.homeWins, f.awayWins] : [f.awayWins, f.homeWins], turnier = turniere.find((e) => e.id === (f.duelId ?? f.eventId));
      const meine = g[seite] || [], partner = meine.length === 2 ? (meine.find((z) => z && z.id !== state.userPlayerId) || {}).id ?? null : null;
      presseNach(state, rl, { fx: f.id, partner, gewonnen: wir > sie, gegner: (g[daheim ? 'awayLines' : 'homeLines'] || []).map((z) => z.id), finale: /final/i.test(f.stage || ''), event: turnier ? turnier.name : '', club: (R.club(state, daheim ? f.awayId : f.homeId) || {}).name || '?' });
    }
  }
  function presseAntwort(state, rl, art) {
    const p = presse(rl), o = p.offen;
    if (!o || !PK.ARTEN.includes(art) || o.antworten.length >= 3) return false;
    const f = PK.folgen(state, art, o.kontext.rivale != null, o.kontext.partner != null);
    if (f.chemie) { const x = ((rl.chemie ||= {})[o.kontext.partner] ||= { c: 0, spiele: 0, s: 0, n: 0 }); x.c = Math.min(100, x.c + f.chemie); }
    ich(state).followers = (ich(state).followers || 0) + f.follower;
    if (f.rivalitaet) { rl.extra[o.kontext.rivale] = Math.max(0, (rl.extra[o.kontext.rivale] || 0) + f.rivalitaet / 4); rl.rivalenListe = R.rivalenListe(state, rl); }
    if (state.trust != null) state.trust = begrenzt(state.trust + f.vertrauen);
    o.antworten.push(art);
    if (o.antworten.length === 3) presseFertig(state, rl, o);
    return true;
  }
  // The boldest answer makes the news. A rival who was not answered humbly answers on social media.
  function presseFertig(state, rl, o) {
    const p = presse(rl), frage = PK.FRAGEN[o.anlass], stufe = Math.max(...o.antworten.map((a) => PK.ARTEN.indexOf(a))), i = o.antworten.findIndex((a) => PK.ARTEN.indexOf(a) === stufe);
    const werte = { event: o.kontext.event, club: o.kontext.club, rival: (R.spieler(state, o.kontext.rivale) || {}).name, me: ich(state).name, partner: (R.spieler(state, o.kontext.partner) || {}).name, n: o.kontext.n };
    alt.pushNews(state, () => 0.5, { category: 'interview', playerId: state.userPlayerId, teamId: state.userTeamId, ...nachricht(state, { headline: [satz('{me} at the press conference', werte)], body: [satz(frage[i][1][stufe], werte)] }) });
    const er = o.kontext.rivale != null && R.spieler(state, o.kontext.rivale);
    if (er && stufe > 0) {
      const liste = PK.ANTWORT[PK.ARTEN[stufe]], text = liste[Math.floor(R.zufall(`${state.startDate}|presse|${o.seit}`) * liste.length)].replace('{me}', String(engine.handleFor(ich(state).name)));
      (state.social ||= {}).posts ||= [];
      state.social.posts.unshift({ id: state.nextId++, date: state.currentDate, likes: Math.round((er.followers || 0) * 0.004), reposts: Math.round((er.followers || 0) * 0.0005), replies: Math.round((er.followers || 0) * 0.0002), views: Math.round((er.followers || 0) * 0.2),
        kind: 'player', authorId: er.id, name: er.name, handle: engine.handleFor(er.name), club: (R.club(state, er.teamId) || {}).name || '', followers: er.followers || 0, verified: true, text, mine: false, tone: 'trash', targetId: state.userPlayerId });
    }
    Object.assign(p, { offen: null, zuletzt: state.currentDate });
  }

  // Saves from an earlier version of the add-on.
  function anpassen(state, rl) {
    if (rl.v < 2) {
      Object.assign(rl, { v: 2, zoff: {}, postBis: 0 });
      delete rl.rivale;
      posts(state, rl);
      rivalen(state, rl);
    }
    // Only adds what is missing. The version comes last, so that a fault is tried again the next time.
    if (rl.v < 3) {
      for (const [k, wert] of Object.entries(OHNE_CAMP())) rl[k] ??= wert;
      if (!rl.partner) try { ablauf.anlegen(state, rl); } catch (e) { delete rl.partner; throw e; }
      rl.v = 3;
    }
    if (rl.v < 4) {
      kanal.anlegen(state, rl);
      rl.v = 4;
    }
    if (rl.v < 5) {
      sponsoren.anlegen(state, rl);
      rl.v = 5;
    }
    if (rl.v < 6) {
      // Better no league than half a one, a new one begins by itself then.
      try { liga.umstellen(state, rl); } catch (e) { log(`Ultimate, league: ${e.stack}`); delete rl.liga; }
      rl.v = 6;
    }
  }
  // Without the add-on time went on. Partners wait for it.
  function luecke(state, rl) {
    if (!rl.partner) return;
    const tage = R.tageBis(rl.partner.heute || rl.heute, state.currentDate);
    ablauf.luecke(state, rl, tage);
    sponsoren.luecke(state, rl, tage);
  }
  // A fault here must not stop the action the player has clicked on. Tried again on the next day.
  let ligaFehler = null;
  function ligaVonSelbst(state, rl) {
    if (ligaFehler === state.currentDate) return;
    try { liga.vonSelbst(state, rl); } catch (e) { ligaFehler = state.currentDate; log(`Ultimate, league: ${e.stack}`); }
  }
  // Before anything else uses our data: a time without the add-on, an older version, a new club.
  const ABGLEICH = [luecke, (state, rl) => { if (rl.team) kanal.luecke(state, rl); }, anpassen, clubWechsel, (state, rl) => sponsoren.angleichen(state, rl), ligaVonSelbst, (state) => { if (replays) replays.saisonwechsel(state); }, (state) => { if (replays) torDesMonats(state, replays.monat(state)); }];
  function torDesMonats(state, x) {
    if (!x || !x.ich) return;
    // month: the hub's language picks the name of the month when the message is shown.
    const werte = { month: x.monat, name: (R.club(state, x.gegen) || {}).name || '?', n: x.anzahl - 1 };
    post(state, satz('Your goal is the goal of the month'), satz('{month}: your goal against {name} beat {n} other goals of the month. The title is yours, you can wear it from your profile.', werte));
  }

  // ---- Sponsors: partners, jobs, relationship ----
  const sponsoren = require('./sponsoren-ablauf.js').erstelle({ R, P, S: Sp, MARKEN, engine, post, satz, t, tweet: alt.postTweet, mansDa: (state) => !!M.region(state), log });
  const ablauf = erstelle({ R, P, MARKEN, engine, post, satz, t, log, sp: sponsoren });
  // The hub also fills up its offers when a career is loaded.
  if (typeof engine.refreshMediaOffers === 'function') {
    const { refreshMediaOffers } = engine;
    engine.refreshMediaOffers = function (state, ...rest) {
      const r = refreshMediaOffers.call(this, state, ...rest);
      try { if (aktiv(state)) sponsoren.angleichen(state, state.rlhu); } catch (e) { log(`Ultimate, jobs: ${e.stack}`); }
      return r;
    };
  }

  // ---- Video channel and own staff ----
  const kanal = kanalAblauf.erstelle({ R, K, LEUTE, POSTS, post, satz, t, tweet: alt.postTweet, hype: hypen, log });
  // Is the date going to change with the next step? Not while a match of the player is open or the season is over.
  const tagEndet = (state) => !state.sacked && !state.freeAgency && state.currentDate < R.saisonEnde(state) && !state.fixtures.some((f) => !f.played && f.date <= state.currentDate && alt.userSideId(state, f) != null);

  // ---- Mans and league ----
  const geldDazu = (state, n) => { if (state.wallet) state.wallet.balance += n; };
  const grantXp = (state, n) => alt.grantXp(state, n);
  // Homework, records, duo connection and scouting from the recordings (W-0018 to W-0022).
  const extras = require('./replays-ablauf.js').erstelle({ R, post, satz, grantXp });
  const mans = require('./mans-ablauf.js').erstelle({ R, M, post, satz, neuePartie, grantXp, geldDazu });
  const liga = require('./liga-ablauf.js').erstelle({ R, L, post, satz, neuePartie, grantXp, geldDazu, abstimmen: (rl, n) => { rl.abst = begrenzt(rl.abst + n); } });

  // ---- Bootcamp ----
  // anteil: how much of the price comes back
  function campAbsagen(state, rl, anteil, grund) {
    const zurueck = Math.round(rl.camp.preis * anteil);
    rl.camp = null;
    geldDazu(state, zurueck);
    if (grund) post(state, satz('Bootcamp cancelled'), satz(grund), satz('You get {m} back.', { m: zurueck }));
  }
  // true: the player should have a look
  function camp(state, rl, tag) {
    if (!rl.camp) return false;
    const { montag, ort: wohin } = rl.camp, weg = (R.spieler(state, state.userPlayerId) || {}).absence;
    if (tag <= montag && Array.from({ length: 7 }, (_, i) => R.plusTage(montag, i)).some((d) => R.sperre(state, d))) { campAbsagen(state, rl, 1, R.TEXT.weg.locked); return true; }
    if (tag === montag && R.fehlt(weg, tag)) { campAbsagen(state, rl, weg.media ? 0.5 : 1, R.TEXT.weg.away); return true; }
    if (tag < R.plusTage(montag, 7)) return false;
    const x = R.campErtrag(state, rl, wohin);
    Object.assign(rl, { camp: null, campEnde: R.plusTage(montag, 6), camps: rl.camps + 1, abst: begrenzt(rl.abst + x.abst) });
    rl.campBonus.rest += x.st;
    if (x.wissen) for (const id of x.clubs) { const w = (rl.wissen[id] ||= { wir: 0, sie: 0 }); Object.assign(w, { wir: begrenzt(w.wir + x.wissen), zuletzt: rl.campEnde }); }
    alt.grantXp(state, x.xp);
    post(state, satz('The bootcamp is over'), satz('Team chemistry is now {n} of 100.', { n: rl.abst }), x.wissen && satz('You know {p} % more about every club in your group.', { p: x.wissen }), x.st && satz('You are stronger at your next RLCS tournament.'));
    return true;
  }
  // The extra strength is used up by tournaments the club really plays.
  function campVerbrauchen(state, rl, tag) {
    for (const f of state.fixtures) {
      if (!f.played || f.date !== tag || f.eventId == null || f.kickoff || f.duelId != null || f.wcId != null || (f.homeId !== state.userTeamId && f.awayId !== state.userTeamId)) continue;
      if (rl.campBonus.rest > 0 && !rl.campBonus.events.includes(f.eventId)) { rl.campBonus.rest--; rl.campBonus.events.push(f.eventId); }
    }
  }
  // Before anything else happens on the days with the new club.
  function clubWechsel(state, rl) {
    if (rl.clubId === state.userTeamId) return;
    Object.assign(rl, { clubId: state.userTeamId, abst: R.ABST_START, wissen: {}, bekannt: stamm(state), campBonus: { rest: 0, events: [] } });
    if (rl.camp) campAbsagen(state, rl, 1, R.TEXT.weg.club);
    // Each on its own: the new club is already noted, what is left out here would never be made up for.
    for (const teil of [ablauf, mans, liga, rl.team && kanal]) if (teil) try { teil.clubWechsel(state, rl); } catch (e) { log(`Ultimate, new club: ${e.stack}`); }
  }
  // Checks everything that is still open against today. true: the player should have a look.
  function pruefen(state, rl) {
    let neu = false;
    for (const e of rl.plan) {
      if (!R.OFFEN.includes(e.st)) continue;
      const fx = partie(state, e);
      if (fx && fx.games.length && fx.homeId === state.userTeamId) continue; // already started, it can be finished
      const grund = e.tag < state.currentDate ? 'missed' : R.pruefe(state, e);
      if (grund) { absagen(state, e, grund); neu = true; } else if (fx) Object.assign(fx, aufstellen(state, e));
    }
    const vorbei = rl.plan.filter((e) => !R.OFFEN.includes(e.st));
    if (vorbei.length > BLEIBT) { const weg = new Set(vorbei.slice(0, vorbei.length - BLEIBT)); rl.plan = rl.plan.filter((e) => !weg.has(e)); }
    return neu;
  }
  // The hub sometimes lets several days pass by itself, so everything is caught up by date.
  function nachholen(state) {
    const rl = state.rlhu;
    let neu = false;
    const versuch = (f) => { try { if (f()) neu = true; } catch (e) { log(`Ultimate, ${rl.heute}: ${e.stack}`); } };
    for (const f of ABGLEICH) versuch(() => f(state, rl));
    while (rl.heute < state.currentDate) {
      rl.heute = R.plusTage(rl.heute, 1);
      const gestern = R.plusTage(rl.heute, -1);
      versuch(() => neueStarter(state, rl, gestern));
      versuch(() => ablauf.ergebnisse(state, rl, gestern));
      versuch(() => campVerbrauchen(state, rl, gestern));
      versuch(() => kanal.sammeln(state, rl, gestern));
      versuch(() => duoImHub(state, rl, gestern));
      versuch(() => presseImHub(state, rl, gestern));
      versuch(() => { for (const e of rl.plan) if (e.st === 'waiting' && e.angefragt < rl.heute) { antworten(state, rl, e); neu = true; } });
      if (R.montag(rl.heute) === rl.heute) versuch(() => woche(state, rl, rl.heute));
      versuch(() => camp(state, rl, rl.heute));
      versuch(() => ablauf.tag(state, rl, rl.heute));
      versuch(() => sponsoren.tag(state, rl, rl.heute));
      if (rl.liga) versuch(() => liga.tag(state, rl, rl.heute));
      if (rl.mans) versuch(() => mans.tag(state, rl, rl.heute));
      versuch(() => kanal.tag(state, rl, rl.heute));
    }
    versuch(() => extras.aufnahmen(state, rl));
    versuch(() => extras.scouting(state, rl));
    versuch(() => posts(state, rl));
    versuch(() => pruefen(state, rl));
    return neu;
  }

  engine.advance = function (state, rand, wie, ...rest) {
    merke(state);
    if (!aktiv(state)) return alt.advance.call(this, state, rand, wie, ...rest);
    // The result window needed them until now. From here on they would count in the hub's table.
    // Recordings of these matches take what they need from them first.
    if (replays) try { replays.einsammeln(state); } catch (e) { log(`Ultimate, replays: ${e.message}`); }
    state.fixtures = state.fixtures.filter((f) => f.rlhu == null || !f.played);
    if (nachholen(state)) return { stopped: 'rlhu' };
    // "next" jumps up to 200 days inside the hub. Answers arrive in between, so walk day by day.
    let r;
    for (let i = 0; i < (wie === 'next' ? 200 : 1); i++) {
      try { if (tagEndet(state)) kanal.abend(state, state.rlhu); } catch (e) { log(`Ultimate, evening: ${e.stack}`); }
      r = alt.advance.call(this, state, rand, wie === 'next' ? 'day' : wie, ...rest);
      const neu = nachholen(state);
      // The opponent of a showmatch can be gone since this morning, then there is no match to point to.
      if (r.stopped === 'matchday' && !state.fixtures.some((f) => f.id === r.fixtureId)) return { stopped: 'rlhu' };
      if (r.stopped !== 'day') return r;
      if (neu) return { stopped: 'rlhu' };
    }
    return r;
  };
  engine.nextUserSeries = function (state, ...rest) {
    const r = alt.nextUserSeries.call(this, merke(state), ...rest);
    if (aktiv(state)) nachholen(state);
    return r;
  };
  engine.startNextSeason = function (state, ...rest) {
    merke(state);
    const versuch = (f) => { try { f(); } catch (e) { log(`Ultimate, new season: ${e.stack}`); } };
    // The hub clears the matches and jumps to the preseason. Whatever happens here, the season has to start.
    versuch(() => {
      if (!aktiv(state)) return;
      for (const f of ABGLEICH) versuch(() => f(state, state.rlhu));
      versuch(() => ablauf.ergebnisse(state, state.rlhu, state.currentDate));
      versuch(() => liga.abschliessen(state, state.rlhu));
      versuch(() => kanal.sammeln(state, state.rlhu, state.currentDate));
    });
    const r = alt.startNextSeason.call(this, state, ...rest);
    versuch(() => {
      if (!aktiv(state)) return;
      const rl = state.rlhu;
      for (const e of rl.plan) if (R.OFFEN.includes(e.st)) absagen(state, e, 'season');
      clubWechsel(state, rl);
      if (rl.camp) campAbsagen(state, rl, 1, R.TEXT.weg.season);
      versuch(() => liga.neueSaison(state, rl));
      while (rl.heute < state.currentDate) { rl.heute = R.plusTage(rl.heute, 1); ablauf.tag(state, rl, rl.heute); versuch(() => sponsoren.tag(state, rl, rl.heute)); if (rl.liga) versuch(() => liga.tag(state, rl, rl.heute)); if (rl.mans) versuch(() => mans.tag(state, rl, rl.heute)); }
      rl.heute = state.currentDate;
      rl.partner.serien = [];
      rl.campBonus.events = [];
    });
    versuch(() => { if (aktiv(state)) kanal.sprung(state, state.rlhu); });
    return r;
  };
  engine.userSideId = function (state, ...rest) { return alt.userSideId.call(this, merke(state), ...rest); };

  // ---- Results ----
  const kopie = (x) => (x === undefined ? undefined : structuredClone(x));
  // Runs one of the hub's functions and takes back everything it changes besides the match itself.
  function ohneSpuren(state, fx, f) {
    const { geheim, vorher = () => null, fertig, aus } = zustaendig(state, fx), gespielt = fx.played;
    const spieler = Object.values(fx.lineups).flat().map((id) => R.spieler(state, id)).filter(Boolean).map((p) => [p, Object.fromEntries(FELDER.map((k) => [k, kopie(p[k])]))]);
    const { social, news, headlines } = state;
    const still = geheim && { posts: social && social.posts.slice(), prompt: social && social.prompt, news: news && news.slice(), headlines: headlines && headlines.slice() };
    const ertrag = vorher();
    const ergebnis = f();
    for (const [p, werte] of spieler) {
      for (const k of FELDER) {
        // After a showmatch the others keep what the hub gives them.
        if (k === 'followers' && !geheim && p.id !== state.userPlayerId) continue;
        if (werte[k] === undefined) delete p[k]; else p[k] = werte[k];
      }
    }
    if (still) {
      if (social) Object.assign(social, { posts: still.posts, prompt: still.prompt });
      if (news) state.news = still.news;
      if (headlines) state.headlines = still.headlines;
    }
    if (fx.played && !gespielt) try { if (fx.forfeited) aus(); else { fertig(ertrag); gezaehlt(state, fx); } } catch (fehler) { log(`Ultimate, result: ${fehler.stack}`); }
    return ergebnis;
  }
  // What counts for the tasks of the partners
  function gezaehlt(state, fx) {
    const gewonnen = (fx.homeId === state.userTeamId) === (fx.homeWins > fx.awayWins);
    if (fx.stage === 'mans') sponsoren.zaehle(state, state.rlhu, 'mans');
    if (fx.stage === 'league' && gewonnen) sponsoren.zaehle(state, state.rlhu, 'liga');
    if (fx.stage === 'scrim' && gewonnen) sponsoren.zaehle(state, state.rlhu, 'scrimsiege');
    if (fx.stage === 'showmatch' && !(eintrag(state, fx.rlhu) || {}).test) sponsoren.show(state, state.rlhu, (eintrag(state, fx.rlhu) || {}).marke, gewonnen);
  }
  function werten(state, e, fx, ertrag) {
    const rl = state.rlhu, selbst = !!fx.userPlayed, [wir, sie] = fx.homeId === state.userTeamId ? [fx.homeWins, fx.awayWins] : [fx.awayWins, fx.homeWins];
    const gewonnen = wir > sie, werte = { name: name(state, e), a: wir, b: sie };
    Object.assign(e, { st: 'played', ergebnis: { wir, sie, selbst, gewonnen } });
    // A test match of the dev app changes nothing in the career.
    if (e.test) { post(state, satz('Test match against {name}: {a}-{b}', werte)); return; }
    try {
      ablauf.zaehle(rl, e.art === 'scrim' ? 'scrims' : 'shows');
      if (e.art === 'show' && gewonnen && R.istRivale(rl, e.gegner)) ablauf.zaehle(rl, 'rivale');
    } catch (fehler) { log(`Ultimate, partners: ${fehler.stack}`); }
    if (e.art === 'scrim') {
      const x = R.scrimErtrag(e.bo, e.fokus, selbst, rl), w = (rl.wissen[e.gegner] ||= { wir: 0, sie: 0 });
      rl.abst = begrenzt(rl.abst + x.abst);
      Object.assign(w, { wir: begrenzt(w.wir + x.wir), sie: begrenzt(w.sie + x.sie), zuletzt: e.tag });
      for (const id of fx.lineups[fx.homeId]) if (id !== state.userPlayerId && !rl.bekannt.includes(id)) rl.bekannt.push(id);
      const strat = x.kickoff && kickoffCalls.STRATS.find((s) => !kickoffCalls.isLearned(state, s));
      if (strat) kickoffCalls.learn(state, strat);
      alt.grantXp(state, x.xp);
      e.ertrag = { abst: x.abst, wissen: x.wir, xp: x.xp };
      post(state, satz('Scrim against {name}: {a}-{b}', werte), satz('Team chemistry is now {n} of 100. You know {p} % about them.', { n: rl.abst, p: w.wir }));
      return;
    }
    const alle = selbst ? ertrag.selbst : ertrag.simuliert, x = gewonnen ? alle.sieg : alle.niederlage;
    ich(state).followers += x.follower;
    if (state.wallet) state.wallet.balance += x.geld;
    const modus = e.gegner.length;
    if (modus === 2 && e.partner != null) R.chemieNach(rl, e.partner, gewonnen, e.tag);
    try { presseNach(state, rl, { fx: fx.id, gewonnen, gegner: e.gegner, partner: modus === 2 ? e.partner ?? null : null, finale: false, event: `${e.von || R.GASTGEBER} Showmatch`, club: name(state, e) }); } catch (fehler) { log(`Ultimate, press: ${fehler.stack}`); }
    rl.rang = { ...rl.rang, [modus]: R.rangNachShow(rl.rang[modus], modus === 1 ? e.gegner[0] : R.spieler(state, e.gegner[0]).teamId, gewonnen) };
    for (const id of e.gegner) rl.extra[id] = (rl.extra[id] || 0) + R.RIVALE_SHOW;
    const tore = (seite) => fx.games.flatMap((g) => g[seite] || []).reduce((n, l) => n + (l.goals || 0), 0);
    rl.shows = [...rl.shows, { ids: e.gegner, tag: e.tag, wir, sie, a: tore(fx.homeId === state.userTeamId ? 'homeLines' : 'awayLines'), b: tore(fx.homeId === state.userTeamId ? 'awayLines' : 'homeLines') }].slice(-200);
    rl.rivalenListe = R.rivalenListe(state, rl);
    e.ertrag = { ...x, zuschauer: alle.zuschauer };
    try { kanal.show(state, rl, e, fx); } catch (fehler) { log(`Ultimate, channel: ${fehler.stack}`); }
    post(state, satz('Showmatch against {name}: {a}-{b}', werte), satz('{n} viewers, {f} new followers and {m}.', { n: alle.zuschauer, f: x.follower, m: x.geld }));
    const schlagzeile = { me: ich(state).name, name: werte.name, a: Math.max(wir, sie), b: Math.min(wir, sie), host: e.von || R.GASTGEBER, n: alle.zuschauer, bo: e.bo };
    alt.pushNews(state, eigene(state, fx, 'news'), { category: 'result', playerId: state.userPlayerId, teamId: state.userTeamId, ...nachricht(state, { headline: [satz(gewonnen ? '{me} wins the {host} showmatch against {name} {a}-{b}' : '{me} loses the {host} showmatch against {name} {b}-{a}', schlagzeile)], body: [satz('{n} people watched the best of {bo}.', schlagzeile)] }) });
  }
  // Own random numbers, so that our matches do not shift the ones of the hub.
  const eigene = (state, fx, wofuer) => { let i = 0; return () => R.zufall([state.startDate, wofuer, fx.id, fx.games.length, i++].join('|')); };
  let dabei = null; // one of the hub's functions may use another one, the outer one does the accounting
  for (const [fn, stelle] of [['simulateFixture', 0], ['simulateNextGame', 0], ['applyUserResult', 1], ['forfeitUserSeries', 0]]) {
    engine[fn] = function (state, fx, ...rest) {
      merke(state);
      if (dabei === fx || !fx || fx.played || !zustaendig(state, fx)) return alt[fn].call(this, state, fx, ...rest);
      rest[stelle] = eigene(state, fx, fn);
      dabei = fx;
      try { return ohneSpuren(state, fx, () => alt[fn].call(this, state, fx, ...rest)); } finally { dabei = null; }
    };
  }

  // ---- Strength bonus in RLCS matches. The hub asks here for simulated and for played ones. ----
  const mehr = (fx, id) => {
    // An error here would stop every RLCS match.
    try {
      if (!aktiv(echt)) return 0;
      const n = R.bonus(echt, echt.rlhu, fx, id);
      return n && echt.fixtures.includes(fx) ? n : 0;
    } catch { return 0; }
  };
  const { boostFor } = talk;
  talk.boostFor = function (fx, id, ...rest) { return boostFor.call(this, fx, id, ...rest) + mehr(fx, id); };
  engine.talkBoostFor = function (fx, id, ...rest) { return alt.talkBoostFor.call(this, fx, id, ...rest) + mehr(fx, id); };

  const { specFor } = scorebug;
  scorebug.specFor = function (a, ...rest) {
    const spec = specFor.call(this, a, ...rest);
    const unser = spec && Array.isArray(spec.header) && a && zustaendig(a.state, a.fx);
    if (!unser) return spec;
    // left is always my side, in the color of my team. Whoever is drawn orange is swapped later (teamfarbe.js).
    const mein = a.state.userTeamId, seite = (x, id) => {
      const name = R.seitenName(a.state, a.fx, id);
      if (!name) return x;
      // Photo and club as one picture. If that fails, the logo of the club stays.
      let karte = null;
      try { karte = bilder && bilder.karten(a.state, a.fx, id, (x || {}).color, { pfad: a.logoFile, dunkel: (logo) => typeof scorebug.darkCrest === 'function' && !!scorebug.darkCrest((a.shades || {})[logo]), teil: (logo) => (a.crops || {})[logo] }); } catch (e) { log(`Ultimate, player card: ${e.message}`); }
      return { ...x, ...name, ...(karte && { logoPath: karte.gross, rlhuTafel: karte.tafel, crop: null, dark: false }) };
    };
    return { ...spec, header: spec.header.map((z) => (z === 'KICK OFF' ? unser.titel : z)), left: seite(spec.left, mein), right: seite(spec.right, a.fx.homeId === mein ? a.fx.awayId : a.fx.homeId) };
  };
  // The score board is much smaller than the card before the match, it has a picture of its own.
  if (typeof scorebug.render === 'function') {
    const { render } = scorebug, klein = (x) => (x && x.rlhuTafel ? { ...x, logoPath: x.rlhuTafel } : x);
    scorebug.render = function (o, ...rest) { return render.call(this, o && o.spec ? { ...o, spec: { ...o.spec, left: klein(o.spec.left), right: klein(o.spec.right) } } : o, ...rest); };
  }
  // Rocket League gets the names of the clubs from the hub, for the scoreboard and for the name of the replay. The match is in the command "arm".
  function mitNamen(befehle) {
    const arm = echt && Array.isArray(befehle) && befehle.map((b) => /^rlcareer_arm (\d+)/.exec(b)).find(Boolean), fx = arm && echt.fixtures.find((f) => f.id === Number(arm[1]));
    if (!fx || !aktiv(echt)) return befehle;
    const mein = echt.userTeamId, ids = [mein, fx.homeId === mein ? fx.awayId : fx.homeId], neu = ids.map((id) => R.seitenName(echt, fx, id));
    if (!neu.every(Boolean)) return befehle;
    const sauber = (text) => String(text).replace(/[;"]/g, ' ').trim(), [ich_, er] = neu.map((x) => sauber(x.name)), clubs = ids.map((id) => (R.club(echt, id) || {}).name).join(' vs ');
    return befehle.map((b) => (/^rlcareer_replay_name /.test(b) ? b.replace(clubs, () => `${ich_} vs ${er}`.replace(/[<>:/\\|?*]/g, ' ')) : b.replace(/^(rlcareer_(?:set_teams|watch_match) ")[^;"]*;[^;"]*/, (_, anfang) => `${anfang}${ich_};${er}`)));
  }
  if (rcon && typeof rcon.send === 'function') {
    const { send } = rcon;
    rcon.send = function (befehle, ...rest) {
      let raus = befehle;
      try { raus = mitNamen(befehle); } catch (e) { log(`Ultimate, names: ${e.message}`); }
      if (replays && echt) try { raus = replays.befehle(echt, raus); } catch (e) { log(`Ultimate, replays: ${e.message}`); }
      return send.call(this, raus, ...rest);
    };
  }

  // ---- What the player does in the tab ----
  const nein = (text) => ({ ok: false, error: t(text) });
  const GEHT_NICHT = 'This is not possible anymore.';

  function anlegen(state) {
    const start = { 1: R.rangStart(state, 1), 2: R.rangStart(state, 2) };
    let rang = start;
    for (let i = VORGESCHICHTE; i > 0; i--) rang = R.rangWoche(state, rang, R.plusTage(R.montag(state.currentDate), -7 * i));
    const rl = { v: 2, naechste: 1, seit: state.currentDate, heute: state.currentDate, clubId: state.userTeamId, plan: [], abst: R.ABST_START, bekannt: [], wissen: {}, strafe: {}, rang, rivalen: {}, bilanz: {}, shows: [], extra: {}, zoff: {}, postBis: 0 };
    posts(state, rl);
    rivalen(state, rl);
    anpassen(state, rl);
    const daheim = (f) => (f.homeId === state.userTeamId ? 'homeLines' : 'awayLines');
    const gespielt = state.fixtures.filter((f) => f.played && f.eventId != null && (f.homeId === state.userTeamId || f.awayId === state.userTeamId));
    rl.bekannt = [...new Set([...gespielt.flatMap((f) => (f.games || []).flatMap((g) => (g[daheim(f)] || []).map((z) => z.id))), ...stamm(state)])].filter((id) => id !== state.userPlayerId);
    return rl;
  }
  function anfrage(state, rl, neu) {
    const e = { id: rl.naechste, st: 'waiting', angefragt: state.currentDate, meinClub: state.userTeamId, ...neu };
    if (R.sperre(state, state.currentDate) || R.planbar(state, rl, e.tag, R.ABENDE[e.art]) || R.pruefe(state, e)) return nein('This day is no longer free.');
    rl.naechste++;
    rl.plan.push(e);
    return { ok: true };
  }
  // One action before a showmatch, by the player or by their social media manager.
  function hypen(state, rl, e, was) {
    e.aktionen[was] = state.currentDate;
    if (was === 'clip' && R.hat(rl, 'clip')) e.extra = 10;
    const werte = { name: name(state, e), date: datum(e.tag), n: e.bo, host: e.von || R.GASTGEBER };
    if (was === 'stream') alt.grantXp(state, XP_STREAM * (R.hat(rl, 'stream') ? 3 : 1));
    else alt.postTweet(state, t({ ank: 'Showmatch against {name} on {date}. Best of {n}, hosted by {host}. Be there!', wort: 'I heard you, {name}. We settle it on the pitch.', clip: 'Found a clip from our last match, {name}. Ready for the next one?' }[was], werte));
    if (was === 'wort') for (const g of e.gegner) rl.extra[g] = (rl.extra[g] || 0) + R.RIVALE_WORT;
  }
  const istTag = (x) => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x));

  const aktionen = {
    start(state) {
      ohneKopie.delete(state);
      if (!gesichert(state)) return nein('The career could not be backed up, so nothing was changed.');
      state.rlhu = state.rlhu || anlegen(state);
      Object.assign(state.rlhu, { hub: version, kopie: R.STAND });
      for (const f of ABGLEICH) f(state, state.rlhu);
      return { ok: true };
    },
    scrim(state, rl, { club, tag, bo, fokus }) {
      if (!istTag(tag) || !R.LAENGE[bo] || !R.FOKUS.includes(fokus) || !R.scrimClubs(state).includes(club)) return nein(GEHT_NICHT);
      if (fokus === 'kick' && kickoffCalls.STRATS.every((s) => kickoffCalls.isLearned(state, s))) return nein(GEHT_NICHT);
      return anfrage(state, rl, { art: 'scrim', gegner: club, tag, bo, fokus, chance: R.scrimChance(state, rl, club, tag) });
    },
    show(state, rl, { ids, partner, tag, bo, marke }) {
      const passt = Array.isArray(ids) && ids.every((id) => R.gegnerMoeglich(state, id))
        && (ids.length === 1 ? partner == null : ids.length === 2 && R.duo(state, R.spieler(state, ids[0]).teamId).join() === ids.join() && R.partner(state, tag).includes(partner));
      if (!istTag(tag) || !Object.hasOwn(R.SHOW_LAENGE, bo) || !passt || !R.showFrei(state, rl, ids)) return nein(GEHT_NICHT);
      if (marke != null && !Sp.praesentierbar(rl, tag).includes(marke)) return nein(GEHT_NICHT);
      return anfrage(state, rl, { art: 'show', ...(marke != null && { marke, von: MARKEN[marke].n }), gegner: ids, partner: partner ?? null, tag, bo, aktionen: {}, chance: R.showChance(state, rl, ids, partner ?? null) });
    },
    // Only in the dev app: a 1v1, best of 1, tomorrow against a random pro, to try the replays quickly. Changes nothing in the career.
    // Tomorrow, because the hub stops at the matches of the next day; one of today it would pass by.
    testspiel(state, rl) {
      const heute = state.currentDate, morgen = R.plusTage(heute, 1);
      if (!dev || (state.career && state.career.pendingMatch != null)) return nein(GEHT_NICHT);
      if (rl.plan.some((e) => e.test && R.OFFEN.includes(e.st))) return nein('There is a test match already.');
      const ids = (state.players || []).filter((p) => p.teamId != null && p.teamId !== state.userTeamId && R.gegnerMoeglich(state, p.id)).map((p) => p.id);
      if (!ids.length) return nein('Nobody is available for that right now.');
      const e = { id: rl.naechste++, art: 'show', test: true, st: 'waiting', angefragt: heute, meinClub: state.userTeamId, gegner: [ids[Math.floor(Math.random() * ids.length)]], partner: null, tag: morgen, bo: 1, aktionen: {} };
      rl.plan.push(e);
      zusagen(state, e);
      // Always on orange: the team color is tested with it (seiten.js).
      const fx = partie(state, e);
      if (fx) fx.seite = 'orange';
      return { ok: true };
    },
    weg(state, rl, { id, warum }) {
      const e = eintrag(state, id), zugesagt = e && e.st === 'accepted', preis = zugesagt && e.art === 'show' ? R.absage(state, rl, warum) : {};
      if (!e || !R.absagbar(state, e) || !preis) return nein(GEHT_NICHT);
      if (zugesagt && e.art === 'scrim') rl.strafe[e.gegner] = R.plusTage(state.currentDate, 30);
      streichen(state, e, null);
      if (zugesagt && e.art === 'show') {
        ich(state).followers -= preis.ab;
        sponsoren.abgesagt(state, rl, e.marke);
        if (warum === 'krank') rl.krank = state.currentDate;
        for (const g of e.gegner) {
          if (preis.sauer) rl.strafe[`p${g}`] = R.plusTage(state.currentDate, preis.sauer);
          if (preis.streit) rl.extra[g] = (rl.extra[g] || 0) + preis.streit;
        }
        if (preis.streit) rl.rivalenListe = R.rivalenListe(state, rl);
        post(state, satz('Showmatch against {name} cancelled', { name: name(state, e) }), satz(R.TEXT.absage[warum]), preis.ab > 0 && satz('That costs you {n} followers.', { n: preis.ab }));
      }
      return { ok: true };
    },
    ersatz(state, rl, { id }) {
      const e = eintrag(state, id);
      if (!e || e.st !== 'declined' || !e.ersatz || R.sperre(state, state.currentDate) || (e.art === 'show' && !R.showFrei(state, rl, e.gegner))) return nein(GEHT_NICHT);
      const neu = { ...e, tag: e.ersatz };
      // The earliest day for a request is the day after tomorrow, here the opponent has already agreed.
      if (R.planbar(state, rl, neu.tag, R.ABENDE[e.art], e.id, 1) || R.pruefe(state, neu)) return nein('This day is no longer free.');
      Object.assign(e, { tag: e.ersatz, ersatz: null, grund: null });
      if (e.marke && !Sp.praesentierbar(rl, e.tag).includes(e.marke)) sponsoren.ohneMarke(state, e);
      zusagen(state, e);
      return { ok: true };
    },
    hype(state, rl, { id, was }) {
      const e = eintrag(state, id), heute = state.currentDate;
      if (!e || e.art !== 'show' || e.st !== 'accepted' || e.tag <= heute || !R.HYPE[was] || e.aktionen[was]) return nein(GEHT_NICHT);
      if (Object.values(e.aktionen).filter((tag) => tag === heute).length >= (R.hat(rl, 'aktion') ? 2 : 1)) return nein('You can only do one of these per day.');
      hypen(state, rl, e, was);
      return { ok: true };
    },
    camp(state, rl, { montag, ort: wohin }) {
      const woche = R.campWochen(state, rl).find((w) => w.montag === montag);
      if (!woche || woche.grund || rl.camp || ![0, 1, 2].includes(wohin) || !R.meinClub(state)) return nein(GEHT_NICHT);
      const preis = R.campPreis(state, rl, wohin);
      if ((state.trust || 0) < R.CAMP_VERTRAUEN) return nein('Your coach does not trust you enough for that yet.');
      if (!state.wallet || state.wallet.balance < preis) return nein('You do not have enough money for that.');
      rl.camp = { montag, ort: wohin, preis };
      geldDazu(state, -preis);
      return { ok: true };
    },
    replay(state, rl, { fx, spiel, t }) {
      const a = replays ? replays.abspielen(state, { fx, spiel, t }) : { error: GEHT_NICHT };
      return a.ok ? a : nein(a.error);
    },
    // The page asks for new recordings when it opens, so a game just played is there at once.
    'replay-holen'(state, rl) {
      if (replays) try { replays.einsammeln(state); } catch (e) { log(`Ultimate, replays: ${e.message}`); }
      try { extras.aufnahmen(state, rl); } catch (e) { log(`Ultimate, replays: ${e.message}`); }
      return { ok: true };
    },
    'replay-highlights'(state) { const a = replays ? replays.highlights(state) : { error: GEHT_NICHT }; return a.ok ? { ok: true } : nein(a.error); },
    'replay-stern'(state, rl, { fx }) { const a = replays ? replays.stern(state, { fx }) : { error: GEHT_NICHT }; return a.ok ? { ok: true } : nein(a.error); },
    'replay-regeln'(state, rl, { regeln }) { const a = replays && regeln && typeof regeln === 'object' ? replays.regeln(state, regeln) : { error: GEHT_NICHT }; return a.ok ? { ok: true } : nein(a.error); },
    'replay-aufraeumen'(state) { const a = replays ? replays.aufraeumen(state) : { error: GEHT_NICHT }; return a.ok ? { ok: true } : nein(a.error); },
    presse(state, rl, { wahl }) { return presseAntwort(state, rl, wahl) ? { ok: true } : nein(GEHT_NICHT); },
    'presse-weg'(state, rl) { const p = presse(rl); if (!p.offen) return nein(GEHT_NICHT); Object.assign(p, { offen: null, zuletzt: state.currentDate }); return { ok: true }; },
    'camp-weg'(state, rl) {
      if (!rl.camp || rl.camp.montag <= state.currentDate) return nein(GEHT_NICHT);
      campAbsagen(state, rl, 0.5, null);
      return { ok: true };
    },
    ...Object.fromEntries(Object.entries({ ...ablauf.aktionen, ...mans.aktionen, ...liga.aktionen }).map(([art, f]) => [art, (state, rl, daten) => (f(state, rl, daten) ? { ok: true } : nein(GEHT_NICHT))])),
    ...Object.fromEntries(Object.entries({ ...kanal.aktionen, ...sponsoren.aktionen }).map(([art, f]) => [art, (state, rl, daten) => { const a = f(state, rl, daten); return a === true ? { ok: true } : nein(a || GEHT_NICHT); }])),
  };
  engine.setDayNote = function (state, tag, text, ...rest) {
    merke(state);
    if (tag !== 'rlhu') return alt.setDayNote.call(this, state, tag, text, ...rest);
    try {
      const { art, ...daten } = JSON.parse(text);
      if (!Object.hasOwn(aktionen, art) || state.mode !== 'player' || state.kickoff) return nein(GEHT_NICHT);
      if (art !== 'start' && !aktiv(state)) return nein(GEHT_NICHT);
      if (art !== 'start') for (const f of ABGLEICH) f(state, state.rlhu);
      return aktionen[art](state, state.rlhu, daten);
    } catch (e) {
      log(`Ultimate, action: ${e.stack}`);
      return nein(GEHT_NICHT);
    }
  };
}

module.exports = { aktivieren };
