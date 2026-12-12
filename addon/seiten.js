'use strict';
// Auslosung der Teamfarbe und Umrechnung der Daten, die der Hub für ein Match schreibt.

// Fest an die Serie gebunden: Die Farbe lässt sich jederzeit neu ausrechnen und übersteht einen Neustart.
function orange(state, fx) {
  if (!state || !fx || fx.spectating || state.userPlayerId == null) return false;
  let h = 0x811c9dc5;
  for (const c of `${state.startDate}|${fx.id}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  // Nachmischen, sonst hängt die Farbe aufeinanderfolgender Serien zusammen.
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 31) === 1;
}

function tauscheAutos(spec) {
  const { ultimateOrange, ...rest } = spec;
  const cars = spec.cars.map((c) => ({ ...c, team: c.team === 0 ? 1 : 0 }));
  return ultimateOrange ? { ...rest, cars } : { ...rest, cars, ultimateOrange: true };
}

function tauscheAnstoss(daten) {
  if (!daten || !daten.teams) return daten;
  const teams = Object.fromEntries(Object.entries(daten.teams).map(([k, v]) => [k === '0' ? '1' : k === '1' ? '0' : k, v]));
  return { ...daten, teams };
}

const tauschePunktezeile = (spec) => spec && { ...spec, left: spec.right, right: spec.left };

module.exports = { orange, tauscheAutos, tauscheAnstoss, tauschePunktezeile };
