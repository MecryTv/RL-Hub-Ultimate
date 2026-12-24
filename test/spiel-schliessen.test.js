'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { aktivieren } = require('../addon/spiel-schliessen.js');

const EXIT = ['rcon_refresh_allowed', 'unreal_command "exit"'];
const RL = 'taskkill /F /IM RocketLeague.exe', BOTS = 'taskkill /F /T /IM RLBotServer.exe';

// Stand-ins for the hub's modules and child_process. `schritt(n)` lets n of the add-on's 2 second steps pass.
function hub({ exitWirkt = true, rconFehler = false } = {}) {
  const h = { gesendet: [], getoetet: [], gesenkt: [], geraeumt: [], logs: [], rl: true, weiter: [] };
  h.engine = {
    applyUserResult: (_state, _fx, r) => r,
    botDifficultyFor: () => 'allstar',
  };
  h.rcon = {
    readConfig: (datei) => ({ port: 9002, password: 'geheim', datei }),
    // Like the hub's module: without port and password nothing goes out.
    send: async (befehle, o) => {
      if (!o || !o.port || !o.password) throw new Error('rcon config missing');
      if (rconFehler) throw new Error('ECONNREFUSED');
      h.gesendet.push(befehle);
      if (exitWirkt) h.rl = false;
    },
  };
  h.cp = {
    execFileSync: (datei, args) => { h.getoetet.push([datei, ...args].join(' ')); if (args.includes('RocketLeague.exe')) h.rl = false; },
    execFile: (_datei, args, _o, fertig) => fertig(null, h.rl && args.join(' ').includes('RocketLeague.exe') ? 'RocketLeague.exe  1234 Console' : 'INFO: No tasks'),
  };
  h.ablauf = aktivieren({
    engine: h.engine, rcon: h.rcon, cp: h.cp, path, bakkes: () => 'C:/bm', log: (m) => h.logs.push(m),
    kurtine: { lower: (d) => h.gesenkt.push(d) }, boards: { cleanup: (g) => h.geraeumt.push(g) },
    beenden: (f) => { h.ende = f; }, warte: () => new Promise((f) => h.weiter.push(f)),
  });
  h.schritt = async (n = 1) => { for (let i = 0; i < n; i++) { h.weiter.splice(0).forEach((f) => f()); await new Promise(setImmediate); } };
  h.serieAus = (r = { seriesOver: true }) => h.engine.applyUserResult({ pendingMatch: 1 }, { id: 1 }, r);
  h.neuesMatch = () => h.engine.botDifficultyFor({ pendingMatch: 2 }, { id: 2 });
  h.hubSchliesst = () => h.rcon.send(EXIT, { port: 9002, password: 'geheim', timeoutMs: 4000 });
  return h;
}

test('when the hub leaves the game open after a series, the add-on closes it', async () => {
  const h = hub();
  assert.deepEqual(h.serieAus(), { seriesOver: true }, 'the hub gets its own result');
  await h.schritt(3);
  assert.deepEqual(h.gesendet, [], 'the hub has its 7 seconds first');
  await h.schritt();
  assert.deepEqual(h.gesendet, [EXIT]);
  await h.schritt();
  assert.deepEqual(h.getoetet, [BOTS], 'the game went by itself, only the bot server is left');
  assert.deepEqual(h.gesenkt, [path.join('C:/bm', 'data', 'rlcareermode', 'curtain')]);
  assert.equal(h.geraeumt.length, 1);
  assert.equal(h.weiter.length, 0, 'and nothing keeps running');
});

test('when the hub closes the game itself, no second exit goes out', async () => {
  const h = hub();
  h.serieAus();
  await h.schritt(2);
  await h.hubSchliesst();
  await h.schritt(20);
  assert.deepEqual(h.gesendet, [EXIT]);
  assert.ok(!h.getoetet.includes(RL));
});

test('a game that ignores the exit is ended after 20 seconds', async () => {
  const h = hub({ exitWirkt: false });
  h.serieAus();
  await h.schritt(13);
  assert.deepEqual(h.getoetet, []);
  await h.schritt();
  assert.deepEqual(h.getoetet, [RL, BOTS]);
});

test('without RCON the game is ended all the same', async () => {
  const h = hub({ rconFehler: true });
  h.serieAus();
  await h.schritt(14);
  assert.deepEqual(h.getoetet, [RL, BOTS]);
});

test('between two games of a series and after an error the game stays', async () => {
  const h = hub();
  h.serieAus({ seriesOver: false });
  h.serieAus({ error: 'x', seriesOver: true });
  h.serieAus(null);
  h.serieAus({ seriesOver: true, alreadyPlayed: true });
  await h.schritt(20);
  assert.deepEqual([h.gesendet, h.getoetet], [[], []]);
});

test('a new match that starts before the exit keeps the open game', async () => {
  const h = hub();
  h.serieAus();
  await h.schritt(2);
  assert.equal(h.neuesMatch(), 'allstar');
  await h.schritt(20);
  assert.deepEqual([h.gesendet, h.getoetet], [[], []]);
});

test('a new match that starts while the game is closing gets a fresh game', async () => {
  const h = hub({ exitWirkt: false });
  h.serieAus();
  await h.schritt(5);
  h.neuesMatch();
  assert.deepEqual(h.getoetet, [RL], 'the hub would load the match into the closing game');
  await h.schritt(20);
  assert.deepEqual(h.getoetet, [RL], 'and the new game is left alone');
});

test('asking for the difficulty of a match that is not starting changes nothing', async () => {
  const h = hub();
  h.serieAus();
  h.engine.botDifficultyFor({ pendingMatch: null }, { id: 3 });
  await h.schritt(4);
  assert.deepEqual(h.gesendet, [EXIT]);
});

test('closing the hub right after the series closes the game too, otherwise not', async () => {
  const h = hub();
  h.ende();
  assert.deepEqual(h.getoetet, []);
  h.serieAus();
  h.ende();
  assert.deepEqual(h.getoetet, [RL, BOTS]);
});

test('a hub without the functions it needs is refused', () => {
  assert.throws(() => aktivieren({ engine: {}, rcon: {}, cp: {}, path, bakkes: () => null }), /missing in this hub version/);
});

test('it says while a game is being closed, so that nothing is opened in it', async () => {
  const h = hub();
  assert.equal(h.ablauf.schliesst(), false);
  h.serieAus();
  assert.equal(h.ablauf.schliesst(), true);
  await h.schritt(5);
  assert.equal(h.ablauf.schliesst(), false, 'gone');
  h.rl = true;
  h.serieAus();
  h.neuesMatch();
  assert.equal(h.ablauf.schliesst(), false, 'a new match has the game now');
});
