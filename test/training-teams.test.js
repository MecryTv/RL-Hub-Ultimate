'use strict';
// The training's own teams and bot names (W-0023): no real clubs and no real pros in a training match.
const test = require('node:test');
const assert = require('node:assert/strict');
const { HEIM, GEGNER, BOTNAMEN, botNamen, wappenId, TITEL, TITEL_ID, botTitel } = require('../addon/training-teams.js');
const worte = require('../addon/sprachen.json');
const { RAENGE, TEAMS } = require('../addon/training-werte.js');

test('one opponent team per rank, with its own name, short name and the rank colours', () => {
  assert.equal(GEGNER.length, RAENGE.length);
  assert.deepEqual(GEGNER.map((g) => g.name), ['Rookie Rollers', 'Trainee Racers', 'Talent Factory', 'Starter Squad', 'Playmaker Lab', 'Captains Club', 'Pro Circuit', 'Icon Society']);
  assert.deepEqual(GEGNER.map((g) => g.abbrev), ['ROK', 'TRN', 'TAL', 'STR', 'PLM', 'CPT', 'PRO', 'ICN']);
  assert.ok(GEGNER.every((g, i) => g.abbrev.length === 3 && g.colors[0] === RAENGE[i].farbe[0]));
  assert.equal(new Set(GEGNER.map((g) => g.abbrev)).size, 8);
  assert.deepEqual({ name: HEIM.name, abbrev: HEIM.abbrev }, { name: 'Ultimate Training', abbrev: 'UTR' });
});

test('bot names: invented, unique, none of the last ones and none already in the match', () => {
  assert.equal(BOTNAMEN.length, 30);
  assert.equal(new Set(BOTNAMEN).size, 30);
  const a = botNamen(5), b = botNamen(3, { zuletzt: BOTNAMEN.slice(0, 6), vergeben: BOTNAMEN.slice(6, 9) });
  assert.equal(new Set(a).size, 5);
  assert.ok(a.every((n) => BOTNAMEN.includes(n)));
  assert.ok(b.every((n) => BOTNAMEN.indexOf(n) >= 9));
});

test('bot names: the bot that has not played for the longest time comes next', () => {
  const bot = (n) => BOTNAMEN.indexOf(n) % 3, [x, y, z, x2] = BOTNAMEN;
  for (let i = 0; i < 20; i++) {
    assert.equal(bot(botNamen(1, { zuletzt: [y, x], bot })[0]), 2, 'one that has not played yet');
    assert.equal(bot(botNamen(1, { zuletzt: [y, x2, z, x], bot })[0]), 2, 'x played again, so z is the oldest');
    assert.deepEqual(botNamen(3, { zuletzt: [z, y, x], bot }).map(bot), [0, 1, 2], 'three different ones in a side');
    assert.ok(!BOTNAMEN.slice(0, 6).includes(botNamen(1, { zuletzt: BOTNAMEN.slice(0, 6), bot: () => 'same' })[0]), 'one bot for all: the names still change');
  }
});

test('crest ids are what the hub accepts for its own art: 20 hex digits, one per crest', () => {
  const ids = ['heim', ...GEGNER.map((g) => g.k)].map(wappenId);
  assert.ok(ids.every((id) => /^[a-f0-9]{20}$/.test(id)));
  assert.equal(new Set(ids).size, 9);
  assert.equal(wappenId('starter'), wappenId('starter'));
});

test('the crests go where the hub looks for its own art, and are written only when they differ', (t) => {
  const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
  const { wappenAblegen, GEGNER: G } = require('../addon/training-teams.js');
  const ziel = fs.mkdtempSync(path.join(os.tmpdir(), 'rlhu-art-'));
  t.after(() => fs.rmSync(ziel, { recursive: true, force: true }));
  const quelle = path.join(__dirname, '..', 'addon');
  assert.equal(wappenAblegen({ fs, path, quelle, ziel }), 16);
  for (const k of ['heim', ...G.map((g) => g.k), ...Object.keys(TEAMS)]) {
    assert.deepEqual(fs.readFileSync(path.join(ziel, `${wappenId(k)}.png`)), fs.readFileSync(path.join(quelle, `training-wappen-${k}.png`)));
  }
  assert.equal(wappenAblegen({ fs, path, quelle, ziel }), 0, 'nothing to write the second time');
});

test('bot titles: three per rank, short, translated, the same for the same match', () => {
  assert.equal(TITEL.length, 8);
  for (const liste of TITEL) {
    assert.equal(liste.length, 3);
    for (const x of liste) {
      assert.ok(x.length <= 20 && !x.includes("'"), x);
      for (const l of ['de', 'es', 'pt', 'fr', 'ar']) assert.ok(worte[x] && worte[x][l], `${x} in ${l}`);
    }
  }
  assert.deepEqual(TITEL_ID, ['RLCS_2026_Challenger', 'RLCS_2026_Challenger', 'RLCS_2026_Challenger', 'RLCS_2026_Contender', 'RLCS_2026_Contender', 'RLCS_2026_Contender', 'RLCS_2026_Regional_Champion', 'RLCS_2026_World_Champion']);
  assert.equal(botTitel(4, 30, 1), botTitel(4, 30, 1));
  assert.ok([0, 1, 2, 3, 4].every((i) => TITEL[4].includes(botTitel(4, 30, i))));
  assert.equal(new Set([0, 1, 2].map((i) => botTitel(2, 7, i))).size, 3, 'three bots of a tier get three titles');
});

test('the cup teams: own names, short names and crests, all of them play in every cup', () => {
  const alle = [HEIM, ...GEGNER, ...Object.values(TEAMS)], M = require('../addon/training-mehr.js')(require('../addon/training-auswertung.js'));
  assert.equal(Object.keys(TEAMS).length, 7);
  assert.equal(new Set(alle.map((x) => x.abbrev || x.kurz)).size, 16);
  assert.equal(new Set(alle.map((x) => x.name)).size, 16);
  assert.equal(new Set(['heim', ...GEGNER.map((g) => g.k), ...Object.keys(TEAMS)].map(wappenId)).size, 16);
  assert.deepEqual(M.cupNeu('2v2').runden[0].slice().sort(), ['ich', ...Object.keys(TEAMS)].sort());
});

test('0.8.0 review: an opponent is not played by the bot of a team mate while others are free', () => {
  const bot = (name) => BOTNAMEN.indexOf(name) % 10; // ten bots, three names each, as in the hub
  // Only the mate's bot has not been an opponent lately, so without looking at the mates it would be the next one.
  const gegen = botNamen(2, { vergeben: [BOTNAMEN[0]], zuletzt: BOTNAMEN.slice(1, 10), bot });
  assert.ok(!gegen.map(bot).includes(0), gegen.join());
});
