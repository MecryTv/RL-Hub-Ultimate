'use strict';
// The training's own teams, crests and bot names (W-0023): a training match shows no real club and no real pro.
// One opponent team per rank, its crest the rank's emblem; the player's side is "Ultimate Training".
const crypto = require('crypto');
const { RAENGE } = require('./training-werte.js');

const NAMEN = ['Spark Rookies', 'Flame Chasers', 'Rocket Crew', 'Orbit Patrol', 'Comet Riders', 'Nova Strikers', 'Pulsar Elite', 'Quasar Legends'];
const KURZ = ['SPK', 'FLM', 'RKT', 'ORB', 'CMT', 'NVA', 'PLS', 'QSR'];
const GEGNER = RAENGE.map((r, i) => ({ k: r.k, name: NAMEN[i], abbrev: KURZ[i], colors: [r.farbe[0], r.farbe[1]] }));
const HEIM = { k: 'heim', name: 'Ultimate Training', abbrev: 'UTR', colors: ['#2d3540', '#e8343f'] };

// Invented player names for the bots, none of them a real pro.
const BOTNAMEN = ['Blitzrad', 'Nimbus', 'Torque', 'Vapor', 'Kestrel', 'Ember', 'Glider', 'Ripcord', 'Zephyr', 'Quillon', 'Rallye',
  'Sprocket', 'Haloed', 'Dunerun', 'Cobalt', 'Wraithe', 'Pinwheel', 'Lumen', 'Brisk', 'Tarmac'];

// The same match always gets the same names (seed: the fixture id); a small LCG is plenty for picking names.
function botNamen(n, seed) {
  const liste = [...BOTNAMEN];
  let x = (Number(seed) || 1) >>> 0;
  const raus = [];
  for (let i = 0; i < n && liste.length; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    raus.push(liste.splice(x % liste.length, 1)[0]);
  }
  return raus;
}

// The hub shows its own art as "custom:<20 hex digits>" from <userData>/custom-art/<id>.png.
const wappenId = (k) => crypto.createHash('sha1').update(`rl-hub-ultimate-training-${k}`).digest('hex').slice(0, 20);

// Copies the crests (addon/training-wappen-<k>.png) into the hub's art folder, only those missing or changed.
function wappenAblegen({ fs, path, quelle, ziel }) {
  fs.mkdirSync(ziel, { recursive: true });
  let n = 0;
  for (const k of [HEIM.k, ...GEGNER.map((g) => g.k)]) {
    const von = fs.readFileSync(path.join(quelle, `training-wappen-${k}.png`)), nach = path.join(ziel, `${wappenId(k)}.png`);
    let da = null;
    try { da = fs.readFileSync(nach); } catch { /* not there yet */ }
    if (da && da.equals(von)) continue;
    fs.writeFileSync(nach, von);
    n++;
  }
  return n;
}

module.exports = { HEIM, GEGNER, BOTNAMEN, botNamen, wappenId, wappenAblegen };
