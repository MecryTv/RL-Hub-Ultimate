'use strict';
// Makes the hub lighter and faster without changing what it does:
// 1. Values the hub works out again on every click, although nothing they depend on has changed, are kept.
// 2. It tidies up its memory in quiet moments.
// 3. While it is in the background, for example during a match, the EXE winds its processes down (src/sparen.rs).
const RUHE = 4000; // ms without activity before tidying up
const HINTERGRUND = 15000; // ms in the background before winding down
const NACHFASSEN = 10 * 60 * 1000; // then again and again, the hub keeps working a little

// What a squad is worth to sponsors, about 1,450 calls per click. The hub searches the whole list of players for each
// of them. Both values only depend on the followers of the squad, so these are the key and nothing can get out of date.
const TEUER = ['sponsorIncome', 'squadPull'];
const GRENZE = 6000; // values per career, a click needs about 1,200
function merken(engine) {
  for (const name of TEUER) if (typeof engine[name] !== 'function') throw new Error(`engine.${name} is missing in this hub version`);
  const speicher = new WeakMap();
  const finde = (state, s, id) => {
    let p = state.players[s.orte.get(id)];
    if (p && p.id === id) return p;
    s.orte = new Map(state.players.map((x, i) => [x.id, i]));
    return state.players[s.orte.get(id)];
  };
  for (const name of TEUER) {
    const alt = engine[name];
    engine[name] = function (state, team, ...rest) {
      // The own club also has creators, that is left to the hub.
      if (!state || !Array.isArray(state.players) || !team || !Array.isArray(team.playerIds) || team.id === state.userTeamId) return alt.call(this, state, team, ...rest);
      let s = speicher.get(state);
      if (!s) speicher.set(state, s = { orte: new Map(), werte: new Map() });
      let key = `${name}|${state.economy}|${rest.join()}`;
      for (const id of team.playerIds) {
        const p = finde(state, s, id);
        if (!p) return alt.call(this, state, team, ...rest);
        key += `|${id}:${p.retired ? '' : p.followers}`;
      }
      if (!s.werte.has(key)) {
        if (s.werte.size >= GRENZE) s.werte.clear();
        s.werte.set(key, alt.call(this, state, team, ...rest));
      }
      const wert = s.werte.get(key);
      return wert && typeof wert === 'object' ? { ...wert } : wert;
    };
  }
}

// fenster: the hub window. pids: function returning all processes of the hub, the main process first.
// zurueck(an, pids): winds down or up. aufraeumen: function that frees memory. Returns what the tests need.
function waechter({ fenster, pids, zurueck, aufraeumen, uhr = { setTimeout, clearTimeout, setInterval, clearInterval }, log }) {
  let klein = false, warten = null, nachfassen = null, ruhe = null;
  const versuch = (f) => { try { f(); } catch (e) { log(`Saving memory: ${e.message}`); } };
  const runter = () => { versuch(aufraeumen); versuch(() => zurueck(true, pids())); klein = true; };
  const weg = () => {
    if (warten) return;
    warten = uhr.setTimeout(() => { runter(); nachfassen = uhr.setInterval(runter, NACHFASSEN); }, HINTERGRUND);
  };
  const da = () => {
    uhr.clearTimeout(warten);
    uhr.clearInterval(nachfassen);
    warten = nachfassen = null;
    if (klein) versuch(() => zurueck(false, pids()));
    klein = false;
  };
  fenster.on('blur', weg);
  fenster.on('minimize', weg);
  fenster.on('focus', da);
  fenster.on('restore', da);
  fenster.on('closed', () => { uhr.clearTimeout(warten); uhr.clearInterval(nachfassen); uhr.clearTimeout(ruhe); });
  return {
    // After every click or day. Tidies up once the player pauses.
    aktiv: () => { uhr.clearTimeout(ruhe); if (!klein) ruhe = uhr.setTimeout(() => versuch(aufraeumen), RUHE); },
  };
}

module.exports = { merken, waechter, RUHE, HINTERGRUND, NACHFASSEN };
