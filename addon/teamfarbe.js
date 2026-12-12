'use strict';
// Hängt die ausgeloste Teamfarbe an den Hub. Der Hub rechnet weiter mit sich selbst als Team 0,
// getauscht wird nur, was an Rocket League, die Bots und die Punktezeile geht.
// Das Ergebnis braucht keinen Rücktausch: Der Hub ordnet es über den Spieler mit "me" zu.
const path = require('path');
const seiten = require('./seiten.js');

function aktivieren({ engine, presets, scorebug, fs, matchDatei, anstossDatei, erzwungen, log }) {
  const stellen = { 'engine.userSideId': engine.userSideId, 'presets.dress': presets.dress, 'presets.onAnotherBody': presets.onAnotherBody, 'scorebug.specFor': scorebug.specFor };
  for (const [name, f] of Object.entries(stellen)) if (typeof f !== 'function') throw new Error(`${name} fehlt in dieser Hub-Version`);

  const istOrange = (state, fx) => {
    if (erzwungen && state && fx && !fx.spectating && state.userPlayerId != null) return erzwungen === 'orange';
    return seiten.orange(state, fx);
  };
  let letztes = null; // die laufende Serie
  let gefragt = null; // die Serie, um die es dem Hub zuletzt ging
  const laeuftAufOrange = () => !!letztes && letztes.state.pendingMatch === letztes.fx.id && istOrange(letztes.state, letztes.fx);
  const anderes = (team) => (laeuftAufOrange() ? 1 - team : team);
  const versuch = (was, f, sonst) => { try { return f(); } catch (e) { log(`Teamfarbe, ${was}: ${e.message}`); return sonst; } };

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
    return a && istOrange(a.state, a.fx) ? seiten.tauschePunktezeile(spec) : spec;
  };

  const normal = (p) => path.resolve(String(p)).toLowerCase();
  const match = normal(matchDatei);
  const anstoss = anstossDatei && normal(anstossDatei);
  const { writeFileSync, readFileSync } = fs;
  fs.writeFileSync = function (datei, daten, ...rest) {
    let raus = daten;
    if (typeof datei === 'string' && typeof daten === 'string') {
      const ziel = normal(datei);
      if (ziel === match && laeuftAufOrange()) raus = versuch('Match-Datei', () => {
        const spec = JSON.parse(daten);
        if (!spec.cars.some((c) => c.type === 'human')) return daten;
        log(`Serie ${letztes.fx.id}: du spielst auf Orange`);
        return JSON.stringify(seiten.tauscheAutos(spec), null, 1);
      }, daten);
      // Im ersten Spiel schreibt der Hub den Anstoß, bevor er das Match als laufend einträgt.
      else if (ziel === anstoss && gefragt && istOrange(gefragt.state, gefragt.fx)) raus = versuch('Anstoß', () => JSON.stringify(seiten.tauscheAnstoss(JSON.parse(daten))), daten);
    }
    return writeFileSync.call(this, datei, raus, ...rest);
  };
  fs.readFileSync = function (datei, ...rest) {
    const daten = readFileSync.call(this, datei, ...rest);
    if (typeof datei !== 'string' || typeof daten !== 'string' || !daten.includes('"ultimateOrange"') || normal(datei) !== match) return daten;
    return versuch('Match-Datei lesen', () => JSON.stringify(seiten.tauscheAutos(JSON.parse(daten)), null, 1), daten);
  };
}

module.exports = { aktivieren };
