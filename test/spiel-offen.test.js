'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { aktivieren } = require('../addon/spiel-offen.js');

const EXIT = ['rcon_refresh_allowed', 'unreal_command "exit"'];
const BM = 'C:/bm';

// Stand-ins for what the add-on touches: the hub's rcon module, child_process, its curtain module and the clock.
function hub({ laeuft = { 'RocketLeague.exe': true, 'RLBotServer.exe': true }, mtime = 100 } = {}) {
  const h = { gesendet: [], getoetet: [], gesenkt: [], jetzt: 0, uhr: null, gestoppt: false, laeuft, mtime, fehler: false };
  h.rcon = { send: (befehle) => { h.gesendet.push(befehle); return Promise.resolve('ok'); } };
  h.cp = {
    execFileSync: (datei, args) => { h.getoetet.push([datei, ...args].join(' ')); return null; },
    execFile: (datei, args, _o, fertig) => {
      if (h.fehler) return fertig(new Error('tasklist failed'));
      const exe = /IMAGENAME eq (\S+)/.exec(args.join(' '))[1];
      fertig(null, h.laeuft[exe] ? `${exe}  1234 Console  1  50.000 K` : 'INFO: No tasks are running which match the specified criteria.');
    },
  };
  h.kurtine = { lower: (ordner) => { h.gesenkt.push(ordner); return true; } };
  h.aufgeraeumt = [];
  h.boards = { cleanup: (grund) => { h.aufgeraeumt.push(grund); } };
  h.gestartet = [];
  h.cp.spawn = (datei, args, o) => { h.gestartet.push([datei, args.join(' '), o.detached]); return { unref() {} }; };
  h.fs = { statSync: () => ({ mtimeMs: h.mtime }) };
  aktivieren({
    rcon: h.rcon, cp: h.cp, kurtine: h.kurtine, boards: h.boards, fs: h.fs, path, beenden: (f) => { h.ende = f; },
    bakkes: () => BM, matchDatei: 'C:/hub/rlbot_match.json',
    jetzt: () => h.jetzt,
    takt: (fn) => { h.uhr = fn; return 7; },
    stopp: (id) => { if (id === 7) h.gestoppt = true; },
  });
  h.toeten = (exe, args = ['/F', '/IM', exe]) => h.cp.execFileSync('taskkill', args, { stdio: 'ignore' });
  return h;
}

test('the hub\'s exit after a series never reaches the game, and the series card comes down', async () => {
  const h = hub();
  assert.equal(await h.rcon.send(EXIT, { timeoutMs: 4000 }), undefined);
  assert.deepEqual(h.gesendet, []);
  assert.deepEqual(h.gesenkt, [path.join(BM, 'data', 'rlcareermode', 'curtain')]);
});

test('every other command goes through unchanged', async () => {
  const h = hub();
  assert.equal(await h.rcon.send(['rlcareer_arm 5 size=1']), 'ok');
  assert.deepEqual(h.gesendet, [['rlcareer_arm 5 size=1']]);
});

test('right after the series the hub kills neither the bot server nor the game', async () => {
  const h = hub();
  await h.rcon.send(EXIT);
  h.jetzt = 9000;
  h.toeten('RLBotServer.exe', ['/F', '/T', '/IM', 'RLBotServer.exe']);
  h.toeten('RocketLeague.exe');
  assert.deepEqual(h.getoetet, []);
});

test('kills before the series ends, after the game kill and after half a minute still happen', async () => {
  const h = hub();
  h.toeten('RocketLeague.exe');
  await h.rcon.send(EXIT);
  h.toeten('RocketLeague.exe');
  h.toeten('RocketLeague.exe', ['/IM', 'RocketLeague.exe', '/F']);
  await h.rcon.send(EXIT);
  h.jetzt = 31000;
  h.toeten('RLBotServer.exe');
  assert.deepEqual(h.getoetet, ['taskkill /F /IM RocketLeague.exe', 'taskkill /IM RocketLeague.exe /F', 'taskkill /F /IM RLBotServer.exe']);
});

test('once the player closes the game, the bot server goes too', async () => {
  const h = hub();
  await h.rcon.send(EXIT);
  await h.uhr();
  assert.deepEqual(h.getoetet, []);
  h.laeuft['RocketLeague.exe'] = false;
  await h.uhr();
  assert.deepEqual(h.getoetet, ['taskkill /F /T /IM RLBotServer.exe']);
  assert.equal(h.gestoppt, true);
});

test('a new match that started in the meantime keeps its bot server', async () => {
  const h = hub();
  await h.rcon.send(EXIT);
  h.laeuft['RocketLeague.exe'] = false;
  h.mtime = 200;
  await h.uhr();
  assert.deepEqual(h.getoetet, []);
  assert.equal(h.gestoppt, true);
});

test('when the process check fails nothing is killed and it checks again later', async () => {
  const h = hub();
  await h.rcon.send(EXIT);
  h.fehler = true;
  await h.uhr();
  assert.deepEqual(h.getoetet, []);
  assert.equal(h.gestoppt, false);
});

test('final #3: after a new match started, the hub\'s late cleanup of the old series leaves it alone, once', async () => {
  const h = hub();
  await h.rcon.send(EXIT);
  h.mtime = 200; // the next match wrote the hub's match file
  h.kurtine.lower('C:/bm/data/rlcareermode/curtain');
  h.boards.cleanup('series over, game closed');
  assert.equal(h.gesenkt.length, 1, 'only our own lowering at the exit');
  assert.deepEqual(h.aufgeraeumt, []);
  h.kurtine.lower('x'); h.boards.cleanup('later');
  assert.equal(h.gesenkt.length, 2); assert.deepEqual(h.aufgeraeumt, ['later']);
});

test('final #3: without a new match the late cleanup runs as the hub wants', async () => {
  const h = hub();
  await h.rcon.send(EXIT);
  h.kurtine.lower('x'); h.boards.cleanup('series over, game closed');
  assert.equal(h.gesenkt.length, 2); assert.deepEqual(h.aufgeraeumt, ['series over, game closed']);
});

test('final #12: a new match ends the moment in which the hub kills are skipped', async () => {
  const h = hub();
  await h.rcon.send(EXIT);
  h.mtime = 200;
  h.toeten('RocketLeague.exe');
  assert.deepEqual(h.getoetet, ['taskkill /F /IM RocketLeague.exe']);
});

test('final #4: when the hub closes before the game, a small helper ends the bot server once the game is gone', async () => {
  const h = hub();
  h.ende();
  assert.deepEqual(h.gestartet, [], 'nothing to do while the game was not kept open');
  await h.rcon.send(EXIT);
  h.ende();
  assert.equal(h.gestartet.length, 1);
  const [datei, args, frei] = h.gestartet[0];
  assert.equal(datei, 'powershell.exe');
  assert.match(args, /Wait-Process -Name RocketLeague/);
  assert.match(args, /Stop-Process -Name RLBotServer/);
  assert.equal(frei, true);
});

test('for everyone since 0.7.0, not only in the dev app', () => {
  assert.doesNotThrow(() => aktivieren({ rcon: { send() {} }, cp: { execFileSync() {} }, kurtine: { lower() {} }, path, bakkes: () => null }));
});
