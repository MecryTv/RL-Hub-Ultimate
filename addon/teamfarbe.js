'use strict';
// Hooks the drawn team color into the hub. The hub keeps treating you as team 0,
// only what goes to Rocket League, the bots and the score bug is swapped.
// The result needs no swapping back: the hub assigns it through the player marked "me".
const path = require('path');
const seiten = require('./seiten.js');

function aktivieren({ engine, presets, scorebug, fs, matchDatei, anstossDatei, erzwungen, log }) {
  const stellen = { 'engine.userSideId': engine.userSideId, 'presets.dress': presets.dress, 'presets.onAnotherBody': presets.onAnotherBody, 'scorebug.specFor': scorebug.specFor };
  for (const [name, f] of Object.entries(stellen)) if (typeof f !== 'function') throw new Error(`${name} is missing in this hub version`);

  const istOrange = (state, fx) => {
    if (erzwungen && state && fx && !fx.spectating && state.userPlayerId != null) return erzwungen === 'orange';
    return seiten.orange(state, fx);
  };
  let letztes = null; // the current series
  let gefragt = null; // the series the hub last asked about
  const laeuftAufOrange = () => !!letztes && letztes.state.pendingMatch === letztes.fx.id && istOrange(letztes.state, letztes.fx);
  const anderes = (team) => (laeuftAufOrange() ? 1 - team : team);
  const versuch = (was, f, sonst) => { try { return f(); } catch (e) { log(`Team color, ${was}: ${e.message}`); return sonst; } };

  const { userSideId } = engine;
  engine.userSideId = function (state, fx, ...rest) {
    gefragt = { state, fx };
    if (state && fx && state.pendingMatch === fx.id) letztes = gefragt;
    return userSideId.call(this, state, fx, ...rest);
  };

  const { dress, onAnotherBody } = presets;
  presets.dress = function (livery, preset, team, ...rest) { return dress.call(this, livery, preset, anderes(team), ...rest); };
  presets.onAnotherBody = function (name, auto, team, ...rest) { return onAnotherBody.call(this, name, auto, anderes(team), ...rest); };

  const { specFor } = scorebug;
  scorebug.specFor = function (a, ...rest) {
    const spec = specFor.call(this, a, ...rest);
    return a && istOrange(a.state, a.fx) ? seiten.orangePunktezeile(spec, scorebug.STYLES) : spec;
  };

  const normal = (p) => path.resolve(String(p)).toLowerCase();
  const match = normal(matchDatei);
  const anstoss = anstossDatei && normal(anstossDatei);
  const { writeFileSync, readFileSync } = fs;
  fs.writeFileSync = function (datei, daten, ...rest) {
    let raus = daten;
    if (typeof datei === 'string' && typeof daten === 'string') {
      const ziel = normal(datei);
      if (ziel === match && laeuftAufOrange()) raus = versuch('match file', () => {
        const spec = JSON.parse(daten);
        if (!spec.cars.some((c) => c.type === 'human')) return daten;
        log(`Series ${letztes.fx.id}: you play on orange`);
        return JSON.stringify(seiten.tauscheAutos(spec), null, 1);
      }, daten);
      // In the first game the hub writes the kickoff before it marks the match as running.
      else if (ziel === anstoss && gefragt && istOrange(gefragt.state, gefragt.fx)) raus = versuch('kickoff', () => JSON.stringify(seiten.tauscheAnstoss(JSON.parse(daten))), daten);
    }
    return writeFileSync.call(this, datei, raus, ...rest);
  };
  fs.readFileSync = function (datei, ...rest) {
    const daten = readFileSync.call(this, datei, ...rest);
    if (typeof datei !== 'string' || typeof daten !== 'string' || !daten.includes('"ultimateOrange"') || normal(datei) !== match) return daten;
    return versuch('reading the match file', () => JSON.stringify(seiten.tauscheAutos(JSON.parse(daten)), null, 1), daten);
  };
}

module.exports = { aktivieren };
