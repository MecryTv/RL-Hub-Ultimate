'use strict';
// Training matches through the hub's Kick Off (W-0023). The window starts them with window.hub.kickoffStart({ rlhuTraining: { format } }).
// Four hooks, each one passes everything through unless the match is a training match:
// - kickoff.createMatch builds the match itself (a custom club for the player, bots from the world) and allows uneven sides,
// - engine.effRating and engine.botRating give our bots the strength the assessor asks for (the hub computes a bot's
//   strength as botRating(effRating(player) + points)),
// - engine.applyUserResult books the result once the series is over.
const W = require('./training-werte.js');

const VORSILBE = 'rlhu-training:';
const NOETIG = [['kickoff', 'createMatch'], ['engine', 'effRating'], ['engine', 'botRating'], ['engine', 'applyUserResult']];

function aktivieren({ kickoff, engine, daten, fenster, log }) {
  for (const [teil, fn] of NOETIG) if (typeof ({ kickoff, engine })[teil][fn] !== 'function') throw new Error(`training: this hub has no ${teil}.${fn}`);
  const orig = { createMatch: kickoff.createMatch, effRating: engine.effRating, botRating: engine.botRating, applyUserResult: engine.applyUserResult };
  let d = daten.laden();
  // The training match running now: its fixture, format, the bots' target ratings and the goals of its games so far.
  let aktuell = null;
  const senden = () => fenster.senden(d);
  const sichern = () => { daten.speichern(d); senden(); };

  function abbrechen() {
    if (!aktuell) return;
    daten.abgebrochen(d, { format: aktuell.format, key: null });
    log(`Training: ${aktuell.format} ended without a result`);
    aktuell = null;
  }

  // The players: the user on a custom club with team mates, opponents on a real club. Any players of the world will do,
  // their strength comes from the assessor.
  function optionen(base, { format: k, bestOf }) {
    const f = W.formatVon(k), frei = [...base.players].filter((p) => p.teamId != null && !p.retired).sort((a, b) => a.id - b.id);
    const gegner = frei.slice(0, f.sie), mit = frei.slice(f.sie, f.sie + f.wir - 1);
    return { home: 'custom', away: gegner[0].teamId, lineups: { home: ['me', ...mit.map((p) => p.id)], away: gegner.map((p) => p.id) },
      me: { name: 'Me', rating: 75 }, control: 'me', teamSize: Math.min(f.wir, f.sie), bestOf: Number(bestOf) || 1 };
  }

  kickoff.createMatch = function (base, opts, id) {
    const tr = opts && opts.rlhuTraining;
    if (!tr || !W.formatVon(tr.format)) return orig.createMatch.call(this, base, opts, id);
    abbrechen();
    const r = orig.createMatch.call(this, base, { ...opts, ...optionen(base, { format: tr.format, bestOf: opts.bestOf }) }, id);
    if (!r.ok) return r;
    const st = r.state, fx = st.fixtures.find((x) => x.id === r.fixtureId), f = W.formatVon(tr.format);
    const team = (tid) => st.teams.find((x) => x.id === tid);
    // Kick Off cuts both sides to one size; the bigger side gets its whole lineup back.
    for (const [tid, n] of [[fx.homeId, f.wir], [fx.awayId, f.sie]]) { const t = team(tid); t.lineup = t.playerIds.slice(0, n); fx.lineups[tid] = t.lineup.slice(); }
    fx.rlhuTraining = { format: tr.format };
    const ft = daten.format(d, tr.format), ziel = new Map();
    for (const pid of team(fx.awayId).lineup) ziel.set(pid, W.rating(W.gegner(ft)));
    for (const pid of team(fx.homeId).lineup) if (pid !== st.userPlayerId) ziel.set(pid, W.rating(ft.s));
    aktuell = { fixtureId: fx.id, format: tr.format, b: W.gegner(ft), ziel, tore: [0, 0] };
    daten.speichern(d);
    log(`Training: ${tr.format}, bots at ${W.rating(W.gegner(ft))}, team mates at ${W.rating(ft.s)}`);
    return r;
  };

  // ponytail: the bot ladder's own floor of 40 stays; the play test shows whether the lowest steps are cut there.
  engine.effRating = function (p) { return aktuell && p && aktuell.ziel.has(p.id) ? aktuell.ziel.get(p.id) : orig.effRating.apply(this, arguments); };
  engine.botRating = function (r) { return aktuell ? r : orig.botRating.apply(this, arguments); };

  engine.applyUserResult = function (st, fx, res) {
    const back = orig.applyUserResult.apply(this, arguments);
    if (!aktuell || !fx || fx.id !== aktuell.fixtureId || !res) return back;
    aktuell.tore = [aktuell.tore[0] + (res.teamGoals || 0), aktuell.tore[1] + (res.oppGoals || 0)];
    if (fx.played) {
      const b = daten.buchen(d, { format: aktuell.format, b: aktuell.b, tore: aktuell.tore, spieler: res.players || [], key: null });
      log(`Training: ${aktuell.format} ${aktuell.tore.join(':')}, estimate ${b.vorher.toFixed(2)} -> ${b.nachher.toFixed(2)}`);
      aktuell = null;
      sichern();
    }
    return back;
  };

  // Requests of the window over its console: "rlhu-training:" and JSON.
  function empfangen(text) {
    if (typeof text !== 'string' || !text.startsWith(VORSILBE)) return false;
    let x;
    try { x = JSON.parse(text.slice(VORSILBE.length)); } catch { return false; }
    if (x && x.art === 'laden') { d = daten.laden(); senden(); return true; }
    if (x && x.art === 'einrichten' && x.rl && typeof x.rl === 'object' && !Array.isArray(x.rl)) {
      const rl = {};
      for (const k of ['1v1', '2v2', '3v3']) if (k in x.rl) { const w = x.rl[k]; rl[k] = w && Number.isInteger(w.rl) && w.rl >= 0 && w.rl <= 7 && Number.isInteger(w.stufe) && w.stufe >= 0 && w.stufe <= 2 ? { rl: w.rl, stufe: w.stufe } : null; }
      daten.einrichten(d, rl);
      sichern();
      return true;
    }
    return false;
  }

  return { empfangen };
}

module.exports = { aktivieren, VORSILBE };
