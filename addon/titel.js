'use strict';
// Brings the title chosen in the profile into the game.
// The hub's own title picker is switched off in 0.2.0-beta.38: it hands matchTitleLines a copy of the save
// with locker: null and so always takes the highest 3v3 title. The real save passes through teamById right before that.
const { zusatzTitel } = require('./karriere.js');

function aktivieren({ engine, titles, log = () => {} }) {
  const stellen = { 'engine.matchTitleLines': engine.matchTitleLines, 'engine.teamById': engine.teamById, 'titles.choices': titles.choices };
  for (const [name, f] of Object.entries(stellen)) if (typeof f !== 'function') throw new Error(`${name} is missing in this hub version`);

  // An error here must not hold up a match, the hub's own choice applies then.
  const oder = (f, sonst) => { try { return f(); } catch (e) { log(`Titles: ${e.message}`); return sonst(); } };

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
      const eigener = zusatzTitel(state, state.seasonHistory).find((t) => t.key === gewaehlt);
      if (!eigener) return zeilen;
      return [...zeilen.filter((z) => !z.startsWith('@you\t')), `@you\t${eigener.id}\t${eigener.text}`];
    }, normal);
  };

  const { choices } = titles;
  titles.choices = function (spieler, ...rest) {
    const liste = choices.call(this, spieler, ...rest);
    if (!echt || !spieler || spieler.id !== echt.userPlayerId || !echt.players.includes(spieler)) return liste;
    return oder(() => {
      const eigene = zusatzTitel(echt, echt.seasonHistory);
      return [...liste, ...eigene.map((t) => ({ key: t.key, id: t.id, text: t.text, display: t.text, kind: t.key.split(':')[t.modus === '3v3' ? 1 : 2], year: t.jahr }))];
    }, () => liste);
  };
}

module.exports = { aktivieren };
