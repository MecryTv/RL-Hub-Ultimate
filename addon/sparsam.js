'use strict';
// Makes the hub lighter and faster without changing what it does:
// 1. Values the hub works out again on every click, although they only change from day to day, are kept for the day.
// 2. It tidies up its memory in quiet moments.
// 3. While it is in the background, for example during a match, the EXE winds its processes down (src/sparen.rs).
const RUHE = 4000; // ms without activity before tidying up
const HINTERGRUND = 15000; // ms in the background before winding down
const NACHFASSEN = 10 * 60 * 1000; // then again and again, the hub keeps working a little

// The sponsor value of every player, about 1,450 calls per click. Depends on the squad, which is part of the key.
const TAEGLICH = ['sponsorIncome', 'squadPull'];
function merken(engine) {
  for (const name of TAEGLICH) if (typeof engine[name] !== 'function') throw new Error(`engine.${name} is missing in this hub version`);
  for (const name of TAEGLICH) {
    const alt = engine[name];
    let tag = null, werte = new Map();
    engine[name] = function (state, team, ...rest) {
      if (!state || !team || !Array.isArray(team.playerIds)) return alt.call(this, state, team, ...rest);
      const heute = [state.startDate, state.userPlayerId, state.currentDate].join('|');
      if (heute !== tag) { tag = heute; werte = new Map(); }
      const key = [team.id, team.playerIds.join(), ...rest].join('|');
      if (!werte.has(key)) werte.set(key, alt.call(this, state, team, ...rest));
      return werte.get(key);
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
