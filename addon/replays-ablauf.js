'use strict';
// What new recordings bring in the main process (W-0018 to W-0022): duo connection, homework of the coach,
// personal records and scouting before big matches. Every recording is handled once. Messages through ultimate.js.
const W = require('./replays-werte.js');

const XP = 150, VERTRAUEN = 3, BONUS_MAX = 3; // homework done; chemistry per game from goals together
const UEBUNG_TEXT = {
  saving: 'Your coach suggests saving in the training of the hub.',
  shooting: 'Your coach suggests shooting in the training of the hub.',
  parkour: 'Your coach suggests parkour in the training of the hub.',
  dribbling: 'Your coach suggests dribbling in the training of the hub.',
  rings: 'Your coach suggests rings in the training of the hub.',
};
const REKORD = {
  tempo: ['New record: fastest goal', 'Your goal against {club} flew at {n} km/h.'],
  hoehe: ['New record: highest goal', 'Your goal against {club} went in at a height of {n} m.'],
  anstoss: ['New record: fastest goal after a kickoff', 'Against {club} you scored {n} seconds after the kickoff.'],
  tore: ['New record: most goals in a game', '{n} goals in one game against {club}.'],
  luftFinale: ['New record: goal from the air in a final', 'A goal from the air in the final against {club}.'],
  paraden: ['New record: most saves in a game', '{n} saves in one game against {club}.'],
  hundert: ['New record: 100 career goals', 'Your 100th goal as a pro.'],
  letzte: ['New record: goal at 0:00', 'Against {club} you scored with the clock at 0:00.'],
};
// Records that count from their first time, the others only when they are beaten.
const ERSTES_MAL = ['luftFinale', 'letzte', 'hundert'];

function erstelle({ R, post, satz, grantXp }) {
  const club = (state, id) => (R.club(state, id) || {}).name || '?';
  const karriereTore = (state) => { const p = R.spieler(state, state.userPlayerId) || {}; return ((p.career && p.career.goals) || 0) + ((p.season && p.season.goals) || 0); };

  // ---- Duo connection ----
  function duo(rl, e) {
    const v = W.verbindung(e);
    if (!v || !(v.ich + v.er)) return;
    const x = ((rl.chemie ||= {})[v.id] ||= { c: 0, spiele: 0, s: 0, n: 0 });
    x.vb = [((x.vb && x.vb[0]) || 0) + v.ich, ((x.vb && x.vb[1]) || 0) + v.er];
    x.c = Math.min(100, x.c + Math.min(BONUS_MAX, v.ich + v.er));
  }

  // ---- Homework: one a week, from the first weakness of a game of mine, done after three games that meet it ----
  function hausaufgabe(state, rl, key, e) {
    if (e.kurz.ich == null) return;
    const tag = String(e.fx.date || state.currentDate), woche = R.montag(tag), h = rl.hausaufgabe;
    if (h && h.woche === woche) {
      if (h.fertig || key === h.von || tag > h.bis) return;
      const ok = W.erfuellt(h.uebung, e);
      if (ok == null) return;
      h.spiele.push(ok);
      if (h.spiele.filter(Boolean).length < 3) return;
      h.fertig = state.currentDate;
      grantXp(state, XP);
      if (state.trust != null) state.trust = Math.max(0, Math.min(100, state.trust + VERTRAUEN));
      post(state, satz('Homework done'), satz(W.AUFGABE[h.uebung]), satz('Three games that met it. {n} XP, and your coach trusts you a little more.', { n: XP }));
      return;
    }
    if (h && h.woche > woche) return; // an old game that came late
    const a = W.trainer(e);
    if (!a || !a.uebung) return;
    rl.hausaufgabe = { uebung: a.uebung, von: key, woche, bis: R.plusTage(woche, 6), spiele: [] };
    post(state, satz('Homework from your coach'), satz(W.AUFGABE[a.uebung]), satz('Meet it in three recorded games until {date}.', { date: R.plusTage(woche, 6) }), satz(UEBUNG_TEXT[a.uebung]));
  }
  function hausaufgabeVorbei(state, rl) {
    const h = rl.hausaufgabe;
    if (!h || h.fertig || h.gemeldet || h.bis >= state.currentDate) return;
    h.gemeldet = true;
    post(state, satz('Homework not done'), satz(W.AUFGABE[h.uebung]), satz('{n} of three games met it. Nothing is lost, the next one comes with your next game.', { n: h.spiele.filter(Boolean).length }));
  }

  // ---- Records and their titles ----
  function rekorde(state, rl, still) {
    const r = rl.replays, liste = W.rekorde(rl, karriereTore(state)), alt = r.rek, neu = {};
    for (const x of liste) if (x) neu[x.art] = x.art === 'hundert' ? (x.erreicht ? 'ja' : null) : `${x.key}|${x.t ?? ''}|${x.wert}`;
    if (alt && !still) {
      for (const x of liste) {
        if (!x || !neu[x.art] || neu[x.art] === alt[x.art] || (alt[x.art] == null && !ERSTES_MAL.includes(x.art))) continue;
        const [titel, text] = REKORD[x.art];
        post(state, satz(titel), satz(text, { club: x.fx ? club(state, x.fx.gegner) : '', n: x.wert }));
      }
    }
    r.rek = neu;
    const titel = (r.titel ||= []);
    for (const k of W.rekordTitel(liste)) if (!titel.some((t) => t.k === k)) titel.push({ k, datum: state.currentDate, saison: state.season });
  }

  // Everything new since the last time. Recordings from before this version are taken as they are, without messages.
  function aufnahmen(state, rl) {
    const r = rl.replays;
    if (!r || !r.spiele) return;
    const alt = !r.extras;
    if (!alt) hausaufgabeVorbei(state, rl);
    for (const [key, e] of Object.entries(r.spiele).sort(([, a], [, b]) => String((a.fx || {}).date).localeCompare(String((b.fx || {}).date)))) {
      if (e.verarbeitet || !e.kurz || !e.fx) continue;
      e.verarbeitet = true;
      if (alt) continue;
      duo(rl, e);
      hausaufgabe(state, rl, key, e);
    }
    r.extras = 1;
    rekorde(state, rl, alt);
  }

  // ---- Scouting: before a league match or a final of mine, once per fixture ----
  function scouting(state, rl) {
    const heute = state.currentDate, morgen = R.plusTage(heute, 1), mein = state.userTeamId, schon = (rl.scouting ||= []);
    for (const f of state.fixtures || []) {
      if (f.played || (f.homeId !== mein && f.awayId !== mein) || f.date < heute || f.date > morgen || schon.includes(f.id)) continue;
      const liga = f.stage === 'league' && f.rlhu != null, finale = /final/i.test(f.stage || '');
      if (!liga && !finale) continue;
      const gegner = f.homeId === mein ? f.awayId : f.homeId, s = W.scouting(rl, gegner);
      if (!s) continue;
      rl.scouting = [...schon, f.id].slice(-30);
      const name = club(state, gegner);
      post(state, satz(finale ? 'Scouting: {club} before the final' : 'Scouting: {club} before your league match', { club: name }),
        satz('From {n} recorded games against them.', { n: s.spiele }),
        s.schuetze && satz('{name} scores most against you: {n} goals.', { name: s.schuetze.name, n: s.schuetze.tore }),
        satz(s.druck === 'frueh' ? 'They press most in the first half of a game.' : 'They press most late in a game.'),
        satz('Your last series against them: {results}.', { results: s.ergebnisse.map(([a, b]) => `${a}:${b}`).join(', ') }),
        satz(UEBUNG_TEXT[s.uebung]));
      return;
    }
  }

  return { aufnahmen, scouting, karriereTore };
}

module.exports = { erstelle, XP, VERTRAUEN, BONUS_MAX };
