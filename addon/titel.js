'use strict';
// Bringt den im Profil gewählten Titel ins Spiel.
// Die Titelauswahl des Hubs ist in 0.2.0-beta.38 abgeschaltet: Er übergibt matchTitleLines eine Kopie des Spielstands
// mit locker: null und nimmt so immer den höchsten 3v3-Titel. Den echten Spielstand sieht er direkt davor in teamById.
const { duelTitel } = require('./karriere.js');

function aktivieren({ engine, titles, log = () => {} }) {
  const stellen = { 'engine.matchTitleLines': engine.matchTitleLines, 'engine.teamById': engine.teamById, 'titles.choices': titles.choices };
  for (const [name, f] of Object.entries(stellen)) if (typeof f !== 'function') throw new Error(`${name} fehlt in dieser Hub-Version`);

  // Ein Fehler hier darf kein Match aufhalten, dann gilt eben die Wahl des Hubs.
  const oder = (f, sonst) => { try { return f(); } catch (e) { log(`Titel: ${e.message}`); return sonst(); } };

  let echt = null;
  const { teamById, matchTitleLines } = engine;
  engine.teamById = function (state, ...rest) {
    echt = state;
    return teamById.call(this, state, ...rest);
  };

  engine.matchTitleLines = function (kopie, ...rest) {
    const normal = () => matchTitleLines.call(this, kopie, ...rest);
    return oder(() => {
      const state = echt && echt.players === kopie.players ? echt : kopie;
      const gewaehlt = state.locker && state.locker.title;
      if (!gewaehlt) return normal();
      const zeilen = matchTitleLines.call(this, { ...kopie, locker: { ...state.locker } }, ...rest);
      const duell = duelTitel(state, state.seasonHistory).find((t) => t.key === gewaehlt);
      if (!duell) return zeilen;
      return [...zeilen.filter((z) => !z.startsWith('@you\t')), `@you\t${duell.id}\t${duell.text}`];
    }, normal);
  };

  const { choices } = titles;
  titles.choices = function (spieler, ...rest) {
    const liste = choices.call(this, spieler, ...rest);
    if (!echt || !spieler || spieler.id !== echt.userPlayerId || !echt.players.includes(spieler)) return liste;
    return oder(() => {
      const duelle = duelTitel(echt, echt.seasonHistory);
      return [...liste, ...duelle.map((t) => ({ key: t.key, id: t.id, text: t.text, display: t.text, kind: t.key.split(':')[2], year: t.jahr }))];
    }, () => liste);
  };
}

module.exports = { aktivieren };
