'use strict';
// Recordings of training matches (W-0030), in the hub's main process: arms the add-on's BakkesMod plugin for every game and
// collects what it wrote. A recording is evaluated once, goes into its match in the training's store, and its file goes.
const A = require('./training-auswertung.js');

const MUSTER = /^training-([0-9a-z]+)-(\d+)\.json$/; // training-<key of the match>-<game>.json
const BERICHTE = 20; // matches that keep their report; the figures of the play profile stay with every match
const WOCHE = 7 * 24 * 3600 * 1000;

function erstelle({ fs, path, bakkes, auswerten, log, jetzt = Date.now }) {
  let scharf = false;

  // The plugin is armed right after the hub's own. lauf: the running training match { fixtureId, key, partien }, or null.
  function befehle(liste, lauf) {
    if (!Array.isArray(liste)) return liste;
    return liste.flatMap((b) => {
      const arm = /^rlcareer_arm (\d+)/.exec(b);
      if (arm && lauf && Number(arm[1]) === lauf.fixtureId) { scharf = true; return [b, `ultimatereplays_arm training-${lauf.key}-${(lauf.partien || 0) + 1}`]; }
      if (scharf && /^rlcareer_disarm\b/.test(b)) { scharf = false; return [b, 'ultimatereplays_arm -']; }
      return [b];
    });
  }

  // lauf: the key of the running match, whose files wait until it is booked. letzte: { key, fx } of the last booked one; the hub
  // writes the path of a replay into its game a moment after the result. Returns whether the store changed.
  function einsammeln(d, lauf = null, letzte = null) {
    const b = bakkes(), ordner = b && path.join(b, 'data', 'ultimatereplays');
    let namen = [], neu = false;
    try { if (ordner) namen = fs.readdirSync(ordner); } catch { /* no plugin yet */ }
    for (const name of namen) {
      const [, key, n] = MUSTER.exec(name) || [], e = key && d.spiele.find((x) => x.key === key);
      // Without a match it may belong to another installation of the add-on. The key is the time the match started.
      if (!key || key === lauf || (!e && jetzt() - parseInt(key, 36) < WOCHE)) continue;
      const datei = path.join(ordner, name);
      if (e && !e.abgebrochen) {
        let text;
        try { text = fs.readFileSync(datei, 'utf8'); } catch { continue; } // busy, the next round tries again
        try {
          const kurz = auswerten(JSON.parse(text)), werte = A.spielwerte(kurz);
          e.aufnahmen = [...(e.aufnahmen || []).filter((x) => x.n !== Number(n)), { n: Number(n), kurz }].sort((x, y) => x.n - y.n);
          if (werte) e.werte = { ...e.werte, [n]: werte };
          neu = true;
        } catch (f) { log(`Training: recording ${name} could not be read: ${f.message}`); }
      }
      try { fs.unlinkSync(datei); } catch { /* the next round tries again */ }
    }
    const e = letzte && d.spiele.find((x) => x.key === letzte.key);
    for (const a of (e && e.aufnahmen) || []) {
      const { replay } = (letzte.fx.games || [])[a.n - 1] || {};
      if (!a.replay && typeof replay === 'string') { a.replay = replay; neu = true; }
    }
    if (neu) for (const x of d.spiele.filter((y) => y.aufnahmen).slice(BERICHTE)) delete x.aufnahmen;
    return neu;
  }

  return { befehle, einsammeln };
}

module.exports = { erstelle };
