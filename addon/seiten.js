'use strict';
// Draws the team color and converts the data the hub writes for a match.

// Tied to the series: the color can be worked out again at any time and survives a restart.
function orange(state, fx) {
  if (!state || !fx || fx.spectating || state.userPlayerId == null) return false;
  if (fx.seite === 'orange') return true; // the test match of the dev app
  let h = 0x811c9dc5;
  for (const c of `${state.startDate}|${fx.id}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  // Mix again, otherwise the colors of consecutive series are related.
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

// The hub's plugin draws my goals into the left box whatever my color in the game, and the boxes take their colors from a style
// of the hub (left blue, right orange). So my team stays on the left and gets a copy of the style with the colors swapped.
function orangePunktezeile(spec, STYLES) {
  if (!spec || !STYLES || typeof STYLES !== 'object') return spec;
  const basis = STYLES[spec.style] ? spec.style : 'regional', stil = STYLES[basis];
  if (!stil) return spec;
  const name = `${basis}-orange`;
  STYLES[name] ||= { ...stil, blue: stil.orange, orange: stil.blue };
  return { ...spec, style: name };
}

module.exports = { orange, tauscheAutos, tauscheAnstoss, orangePunktezeile };
