'use strict';
// The training's own teams, crests and bot names (W-0023): a training match shows no real club and no real pro.
// One opponent team per rank, its crest the rank's emblem; the player's side is "Ultimate Training".
const crypto = require('crypto');
const { RAENGE, TEAMS } = require('./training-werte.js');

const GEGNER = RAENGE.map((r) => ({ k: r.k, name: r.team, abbrev: r.kurz, colors: [r.farbe[0], r.farbe[1]] }));
const team = (k) => ({ k, name: TEAMS[k].name, abbrev: TEAMS[k].kurz, colors: TEAMS[k].farbe }); // a cup team
const HEIM = { k: 'heim', name: 'Ultimate Training', abbrev: 'UTR', colors: ['#2d3540', '#e8343f'] };

// The bots' titles in the game, three per rank. The game picks a title's look by its id, so each rank borrows the id of a
// hub title of fitting weight.
const TITEL = RAENGE.map((r) => r.titel);
const TITEL_ID = ['RLCS_2026_Challenger', 'RLCS_2026_Challenger', 'RLCS_2026_Challenger', 'RLCS_2026_Contender', 'RLCS_2026_Contender',
  'RLCS_2026_Contender', 'RLCS_2026_Regional_Champion', 'RLCS_2026_World_Champion'];
// The i-th bot of a match at tier t; three bots of one tier get three different titles.
const botTitel = (t, seed, i) => TITEL[t][((Math.abs(Number(seed)) || 0) + i) % 3];

// Invented player names for the bots, none of them a real pro. The hub picks the bot that plays a player by his name, and
// it has ten with a way of playing of their own: these are three names for each of them (hub 0.2.0-beta.38).
const BOTNAMEN = ['Blitzrad', 'Nimbus', 'Torque', 'Vapor', 'Kestrel', 'Ember', 'Glider', 'Ripcord', 'Zephyr', 'Quillon', 'Rallye',
  'Sprocket', 'Haloed', 'Cobalt', 'Wraithe', 'Pinwheel', 'Lumen', 'Brisk', 'Tarmac', 'Pebble', 'Fennel', 'Onyx', 'Tundra',
  'Heron', 'Thistle', 'Quartz', 'Umber', 'Bramble', 'Rook', 'Drift'];

// Names for one side of a match, so that the player has to adjust every time: each comes from the bot that has not
// played for the longest time. zuletzt: the side's last names, newest first; vergeben: names already in this match, whose
// bots are the last choice;
// bot: which bot plays a name.
function botNamen(n, { zuletzt = [], vergeben = [], bot = (name) => name, zufall = Math.random } = {}) {
  const war = [...vergeben, ...zuletzt], raus = [];
  const aelteste = (liste, was) => {
    const her = (x) => { const i = war.findIndex((y) => was(y) === was(x)); return i < 0 ? Infinity : i; };
    const max = Math.max(...liste.map(her));
    return liste.filter((x) => her(x) === max);
  };
  for (let i = 0; i < n; i++) {
    const frei = aelteste(aelteste(BOTNAMEN.filter((x) => !vergeben.includes(x) && !raus.includes(x)), bot), (x) => x);
    raus.push(frei[Math.floor(zufall() * frei.length)]);
    war.unshift(raus.at(-1));
  }
  return raus;
}

// The hub shows its own art as "custom:<20 hex digits>" from <userData>/custom-art/<id>.png.
const wappenId = (k) => crypto.createHash('sha1').update(`rl-hub-ultimate-training-${k}`).digest('hex').slice(0, 20);

// Copies the crests (addon/training-wappen-<k>.png) into the hub's art folder, only those missing or changed.
function wappenAblegen({ fs, path, quelle, ziel }) {
  fs.mkdirSync(ziel, { recursive: true });
  let n = 0;
  for (const k of [HEIM.k, ...GEGNER.map((g) => g.k), ...Object.keys(TEAMS)]) {
    const von = fs.readFileSync(path.join(quelle, `training-wappen-${k}.png`)), nach = path.join(ziel, `${wappenId(k)}.png`);
    let da = null;
    try { da = fs.readFileSync(nach); } catch { /* not there yet */ }
    if (da && da.equals(von)) continue;
    fs.writeFileSync(nach, von);
    n++;
  }
  return n;
}

module.exports = { HEIM, GEGNER, team, BOTNAMEN, botNamen, TITEL, TITEL_ID, botTitel, wappenId, wappenAblegen };
