'use strict';
// Training matches through the hub's Kick Off (W-0023). The window starts them with window.hub.kickoffStart({ rlhuTraining: { format, art } });
// art names a special match (training-mehr.js), whose opponents, series, length and boost are decided here.
// Four hooks, each one passes everything through unless the match is a training match:
// - kickoff.createMatch builds the match itself (a custom club for the player, bots from the world) and allows uneven sides,
// - engine.effRating and engine.botRating give our bots the strength the assessor asks for (the hub computes a bot's
//   strength as botRating(effRating(player) + points)). The target sits on the training match's own copies of the
//   players, so no career or Kick Off player is ever touched, even if a training match never ends,
// - engine.applyUserResult books the result once the series is over.
// And, if the hub has them, scorebug.render: a training match shows no bot tactic ("Attacking") in the score line,
// and engine.matchTitleLines: its bots show our training titles instead of RLCS titles.
const nodeFs = require('fs');
const nodePath = require('path');
const W = require('./training-werte.js');
const T = require('./training-teams.js');
const A = require('./training-auswertung.js');
const M = require('./training-mehr.js')(A);

const VORSILBE = 'rlhu-training:';
const SCHAUEN = 10 * 1000, WARTEN = 30 * 60 * 1000; // looking for recordings, after the last game was armed
const NOETIG = [['kickoff', 'createMatch'], ['engine', 'effRating'], ['engine', 'botRating'], ['engine', 'applyUserResult']];
const ZIEL = 'rlhuZiel'; // a training bot's target rating, on the match's own player object

// The real RL ranks for 1v1, 2v2 and 3v3 from the window: tier 0-7 and stage 0-2, or null for "I don't know".
// Anything else is left out, so an invalid rank changes nothing.
function pruefeRL(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const rl = {};
  for (const k of ['1v1', '2v2', '3v3']) {
    if (!(k in x)) continue;
    const w = x[k];
    if (w === null) rl[k] = null;
    else if (w && Number.isInteger(w.rl) && w.rl >= 0 && w.rl <= 7 && Number.isInteger(w.stufe) && w.stufe >= 0 && w.stufe <= 2) rl[k] = { rl: w.rl, stufe: w.stufe };
  }
  return rl;
}

function aktivieren({ kickoff, engine, scorebug, titles, playerBots, i18n, worte = {}, daten, fenster, rcon, aufnahmen, zeigen, log, fs = nodeFs, path = nodePath, jetzt = () => new Date(), zufall = Math.random, takt = setInterval }) {
  for (const [teil, fn] of NOETIG) { const modul = ({ kickoff, engine })[teil]; if (!modul || typeof modul[fn] !== 'function') throw new Error(`training: this hub has no ${teil}.${fn}`); }
  const orig = { createMatch: kickoff.createMatch, effRating: engine.effRating, botRating: engine.botRating, applyUserResult: engine.applyUserResult };
  let d = daten.laden();
  // The training match running now: its key, fixture, format, the bots' target ratings and the goals of its games so far.
  // letzte: key and fixture of the last booked one, the hub adds the paths of its replays a moment later.
  let aktuell = null, letzte = null;
  const senden = () => fenster.senden(d);
  // Errors of our own store are logged, never passed on to the hub.
  const sichern = () => { try { daten.speichern(d); } catch (e) { log(`Training: could not save: ${e.message}`); } senden(); };

  function abbrechen() {
    if (!aktuell) return;
    const { format: k, key } = aktuell;
    aktuell = null;
    try { daten.abgebrochen(d, { format: k, key }); } catch (e) { log(`Training: ${e.message}`); }
    log(`Training: ${k} ended without a result`);
  }

  // ---- Recordings (W-0030) ----
  function sammeln() {
    if (!aufnahmen) return;
    try { if (aufnahmen.einsammeln(d, aktuell && aktuell.key, letzte)) sichern(); } catch (e) { log(`Training, recordings: ${e.message}`); }
  }
  let uhr = null, bis = 0;
  function beobachten() {
    bis = jetzt().getTime() + WARTEN;
    if (uhr) return;
    uhr = takt(() => { sammeln(); if (jetzt().getTime() > bis) { clearInterval(uhr); uhr = null; } }, SCHAUEN);
    if (uhr && uhr.unref) uhr.unref();
  }
  // Everything the hub sends to BakkesMod comes through here; for a training match our plugin is armed along with it.
  if (aufnahmen && rcon && typeof rcon.send === 'function') {
    const { send } = rcon;
    rcon.send = function (befehle, ...rest) {
      let raus = befehle;
      try { raus = aufnahmen.befehle(befehle, aktuell); if (aktuell) beobachten(); } catch (e) { log(`Training, recordings: ${e.message}`); }
      return send.call(this, raus, ...rest);
    };
  }

  // Which of the hub's bots plays a name at this strength; above its limit the hub sends its stand-in instead.
  const botBei = (staerke) => (name) => {
    if (!playerBots || typeof playerBots.playerStrength !== 'function') return name;
    try { return (playerBots.playerStrength({ name }, staerke) || {}).id; } catch { return name; }
  };

  // The players: the user on a custom club with team mates, opponents on a real club. Any players of the world will do,
  // their strength comes from the assessor.
  function optionen(base, { format: k, bestOf }) {
    const f = W.formatVon(k), frei = [...base.players].filter((p) => p.teamId != null && p.teamId >= 0 && !p.retired).sort((a, b) => a.id - b.id);
    const gegner = frei.slice(0, f.sie), mit = frei.slice(f.sie, f.sie + f.wir - 1);
    return { home: 'custom', away: gegner[0].teamId, lineups: { home: ['me', ...mit.map((p) => p.id)], away: gegner.map((p) => p.id) },
      me: { name: 'Me', rating: 75 }, control: 'me', teamSize: Math.min(f.wir, f.sie), bestOf: Number(bestOf) || 1 };
  }

  kickoff.createMatch = function (base, opts, id) {
    // Any new match ends a training match that never got a result.
    abbrechen();
    const tr = opts && opts.rlhuTraining;
    if (!tr || !W.formatVon(tr.format)) return orig.createMatch.call(this, base, opts, id);
    try {
      const rl = pruefeRL(tr.rl);
      if (rl) daten.einrichten(d, rl); // the rank chosen on the page, even if it was not saved before Play
      const { art } = tr;
      if (art != null && !(M.ARTEN.includes(art) && M.geht(d, tr.format, art, jetzt()))) return { ok: false, error: 'This match is not open right now.' };
      const o = { ...opts, ...(art && M.vorgabe(art)) };
      const r = orig.createMatch.call(this, base, { ...o, ...optionen(base, { format: tr.format, bestOf: o.bestOf }) }, id);
      if (!r.ok) return r;
      const st = r.state, fx = st.fixtures.find((x) => x.id === r.fixtureId), f = W.formatVon(tr.format);
      const team = (tid) => st.teams.find((x) => x.id === tid), spieler = (pid) => st.players.find((p) => p.id === pid);
      // Kick Off cuts both sides to one size; the bigger side gets its whole lineup back.
      for (const [tid, n] of [[fx.homeId, f.wir], [fx.awayId, f.sie]]) { const t = team(tid); t.lineup = t.playerIds.slice(0, n); fx.lineups[tid] = t.lineup.slice(); }
      fx.rlhuTraining = { format: tr.format, ...(art && { art }) };
      const ft = daten.format(d, tr.format), b = art ? W.klemmen(M.stufe(d, tr.format, art, jetzt())) : W.gegner(ft);
      for (const pid of team(fx.awayId).lineup) spieler(pid)[ZIEL] = W.rating(b);
      for (const pid of team(fx.homeId).lineup) if (pid !== st.userPlayerId) spieler(pid)[ZIEL] = W.rating(ft.s);
      // Own teams, crests and bot names on the match's copies: no real club and no real pro in a training match.
      // A cup match is against the drawn team.
      const heim = team(fx.homeId), gast = team(fx.awayId), eigen = art === 'cup' ? M.cupGegner(d.cup) : null;
      const g = eigen ? T.team(eigen) : T.GEGNER[W.rangVon(b).t];
      Object.assign(heim, { name: T.HEIM.name, abbrev: T.HEIM.abbrev, logo: `custom:${T.wappenId(T.HEIM.k)}`, colors: T.HEIM.colors.slice() });
      Object.assign(gast, { name: g.name, abbrev: g.abbrev, logo: `custom:${T.wappenId(g.k)}`, colors: g.colors.slice() });
      // Other team mates and other opponents in every match, also after one without a result (the save below keeps them).
      const mates = heim.lineup.filter((pid) => pid !== st.userPlayerId), bots = [...mates, ...gast.lineup], war = d.zuletzt || { mates: [], gegner: [] };
      const mit = T.botNamen(mates.length, { zuletzt: war.mates, bot: botBei(W.rating(ft.s)), zufall });
      const gegen = T.botNamen(gast.lineup.length, { zuletzt: war.gegner, vergeben: mit, bot: botBei(W.rating(b)), zufall });
      bots.forEach((pid, i) => { spieler(pid).name = [...mit, ...gegen][i]; });
      d.zuletzt = { mates: [...mit, ...war.mates].slice(0, 6), gegner: [...gegen, ...war.gegner].slice(0, 6) };
      // Each bot's title follows the tier it plays at.
      const titel = {};
      bots.forEach((pid, i) => { const r = W.rangVon(gast.lineup.includes(pid) ? b : ft.s).t; titel[pid] = { t: r, text: T.botTitel(r, fx.id, i) }; });
      daten.speichern(d);
      aktuell = { key: jetzt().getTime().toString(36), fixtureId: fx.id, format: tr.format, art, gegner: eigen, b, tore: [0, 0], titel }; // only once the store has it
      log(`Training: ${tr.format}${art ? ` (${art})` : ''}, bots at ${W.rating(b)}, team mates at ${W.rating(ft.s)}`);
      return r;
    } catch (e) {
      log(`Training: the match could not be started: ${e.message}`);
      return { ok: false, error: 'The match could not be started.' };
    }
  };

  // ponytail: the bot ladder's own floor of 40 stays; the play test shows whether the lowest steps are cut there.
  // The hub asks botRating right after effRating for each bot, so effRating of a training bot lets exactly the next
  // botRating pass its value through.
  let roh = false;
  engine.effRating = function (p) {
    roh = !!(p && p[ZIEL] != null);
    return roh ? p[ZIEL] : orig.effRating.apply(this, arguments);
  };
  engine.botRating = function (r) {
    if (roh) { roh = false; return r; }
    return orig.botRating.apply(this, arguments);
  };

  engine.applyUserResult = function (st, fx, res) {
    const back = orig.applyUserResult.apply(this, arguments);
    // A result the hub refused (it answers with an error) counts for nothing here either.
    if (!aktuell || !fx || fx.id !== aktuell.fixtureId || !res || (back && back.error)) return back;
    // The hub's own result flow goes on after this; an error of ours must not stop it.
    try {
      aktuell.tore = [aktuell.tore[0] + (res.teamGoals || 0), aktuell.tore[1] + (res.oppGoals || 0)];
      // The player's own numbers over all games of the series, and the best single game.
      const ich = (res.players || []).find((p) => p && p.me) || {}, zahl = (x) => (Number.isFinite(x) ? x : 0);
      aktuell.ich = Object.fromEntries(['goals', 'shots', 'saves', 'assists', 'score'].map((k) => [k, zahl((aktuell.ich || {})[k]) + zahl(ich[k])]));
      aktuell.linien = A.linienDazu(aktuell.linien, res);
      aktuell.partien = (aktuell.partien || 0) + 1;
      aktuell.besteTore = Math.max(aktuell.besteTore || 0, zahl(ich.goals));
      aktuell.meisteTore = Math.max(aktuell.meisteTore || 0, zahl(res.teamGoals) + zahl(res.oppGoals));
      if (fx.played) {
        const a = aktuell;
        aktuell = null;
        letzte = { key: a.key, fx };
        // The player is always the home side; the series is won by games, the goals only when the hub keeps no wins.
        const siege = Number.isFinite(fx.homeWins) && Number.isFinite(fx.awayWins) ? [fx.homeWins, fx.awayWins] : undefined;
        const sieg = siege ? siege[0] > siege[1] : a.tore[0] > a.tore[1];
        const b = daten.buchen(d, { format: a.format, b: a.b, tore: a.tore, sieg, bestOf: fx.bestOf || 1, spieler: res.players || [], key: a.key, fx: a.fixtureId, siege,
          ...(a.art && { art: a.art, ohneRang: M.ohneRang(a.art), gegner: a.gegner }),
          serie: { ich: a.ich, partien: a.partien, besteTore: a.besteTore, meisteTore: a.meisteTore, ...(a.linien && { linien: a.linien }) } });
        log(`Training: ${a.format} ${a.tore.join(':')}, estimate ${b.vorher.toFixed(2)} -> ${b.nachher.toFixed(2)}`);
        sichern();
        if (aufnahmen) beobachten(); // the clock may have run out in a long pause
      }
    } catch (e) { aktuell = null; log(`Training: the result could not be booked: ${e.message}`); }
    return back;
  };

  // The goal banner ("scored by") takes a player's best title through engine.bestTitle. Our bots carry their target on
  // the training match's own player copies, so only they get the training title.
  if (typeof engine.bestTitle === 'function') {
    const { bestTitle } = engine;
    engine.bestTitle = function (p, ...rest) {
      const x = aktuell && aktuell.titel && p && p[ZIEL] != null && aktuell.titel[p.id];
      if (!x) return bestTitle.call(this, p, ...rest);
      const text = titelText(x.text);
      return { id: T.TITEL_ID[x.t], text, display: text };
    };
  }

  // The score line writes layout.json with one picture per bot tactic; without them the game shows none.
  if (scorebug && typeof scorebug.render === 'function') {
    const { render } = scorebug;
    scorebug.render = async function (o, ...rest) {
      const lay = await render.call(this, o, ...rest);
      try {
        if (aktuell && lay && lay.tactics && o && o.dir && o.spec && String(o.spec.matchId) === String(aktuell.fixtureId)) {
          lay.tactics.files = {};
          const datei = path.join(o.dir, 'layout.json');
          fs.writeFileSync(datei + '.tmp', JSON.stringify(lay, null, 1), 'utf8');
          fs.renameSync(datei + '.tmp', datei);
        }
      } catch (e) { log(`Training, score line: ${e.message}`); }
      return lay;
    };
  }

  // The hub writes one title line per player before a match: "key\ttitle id\ttext". Our bots get our titles, in the hub's
  // language; Arabic shows the English one, since the game draws titles in its own font.
  const sprache = () => (i18n && typeof i18n.getLanguage === 'function' ? i18n.getLanguage() : 'en');
  const titelText = (text) => { const l = sprache(); return (l !== 'ar' && (worte[text] || {})[l]) || text; };
  if (typeof engine.matchTitleLines === 'function') {
    const { matchTitleLines } = engine;
    const schluessel = (name) => (titles && typeof titles.keyOf === 'function' ? titles.keyOf(name) : String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, ''));
    engine.matchTitleLines = function (st, ...rest) {
      const zeilen = matchTitleLines.call(this, st, ...rest);
      try {
        if (!aktuell || !aktuell.titel || !st || !Array.isArray(st.players) || !(st.fixtures || []).some((f) => f.id === aktuell.fixtureId)) return zeilen;
        const eigene = new Map();
        for (const [pid, x] of Object.entries(aktuell.titel)) {
          const p = st.players.find((q) => q.id === Number(pid));
          if (p) eigene.set(schluessel(p.name), `${T.TITEL_ID[x.t]}\t${titelText(x.text)}`);
        }
        return [...zeilen.filter((z) => !eigene.has(String(z).split('\t')[0])), ...[...eigene].map(([k, z]) => `${k}\t${z}`)];
      } catch (e) { log(`Training, titles: ${e.message}`); return zeilen; }
    };
  }

  // Requests of the window over its console: "rlhu-training:" and JSON.
  function empfangen(text) {
    if (typeof text !== 'string' || !text.startsWith(VORSILBE)) return false;
    let x;
    try { x = JSON.parse(text.slice(VORSILBE.length)); } catch { return false; }
    if (x && x.art === 'laden') {
      try { d = daten.laden(); } catch (e) { log(`Training: could not read the store: ${e.message}`); }
      sammeln();
      senden();
      return true;
    }
    // Watch in game: a moment of a recorded game. The answer goes along with the data once, it is not stored.
    if (x && x.art === 'zeigen') {
      const e = x.key && d.spiele.find((y) => y.key === x.key), a = e && (e.aufnahmen || []).find((y) => y.n === x.n);
      if (!a || !zeigen) return false;
      const r = zeigen(a.replay, { kurz: a.kurz }, x.t);
      fenster.senden({ ...d, meldung: r.ok ? { text: r.startet ? 'Rocket League is starting without anticheat. Press NO at its prompt, the replay then opens by itself.' : 'The replay opens in Rocket League.' } : { text: r.error, fehler: true } });
      return true;
    }
    // Start rank: an even format starts again from its real rank, with test matches.
    if (x && x.art === 'zuruecksetzen' && ['1v1', '2v2', '3v3'].includes(x.format)) {
      // The rank chosen on the page goes along, so the format starts again from it.
      const rl = 'rl' in x ? pruefeRL({ [x.format]: x.rl }) : null;
      try { if (rl && x.format in rl) daten.einrichten(d, rl); daten.zuruecksetzen(d, x.format); } catch (e) { log(`Training: ${e.message}`); }
      sichern();
      return true;
    }
    // A cup or a session: one of each at a time, in a placed format. Giving one up makes room.
    const teil = x && { cup: 'cup', cupEnde: 'cup', einheit: 'einheit', einheitEnde: 'einheit' }[x.art];
    if (teil) {
      if (x.art !== teil) delete d[teil];
      else {
        const f = ['1v1', '2v2', '3v3'].includes(x.format) && d.formate[x.format], frei = !d[teil] || d[teil].fertig;
        const neu = f && f.tests === 0 && frei && (teil === 'cup' ? M.cupNeu(x.format, zufall) : M.einheitNeu(x.format, x.schwerpunkt));
        if (!neu) return false;
        d[teil] = neu;
      }
      sichern();
      return true;
    }
    const rl = x && x.art === 'einrichten' ? pruefeRL(x.rl) : null;
    if (rl) {
      try { daten.einrichten(d, rl); } catch (e) { log(`Training: ${e.message}`); }
      sichern();
      return true;
    }
    return false;
  }

  return { empfangen };
}

module.exports = { aktivieren, VORSILBE };
