'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { einrichten, BEFEHLE, HUB_FEHLT } = require('../addon/plugin.js');

function ordner(t) {
  const wurzel = fs.mkdtempSync(path.join(os.tmpdir(), 'rlhu-plugin-'));
  t.after(() => fs.rmSync(wurzel, { recursive: true, force: true }));
  const bakkes = path.join(wurzel, 'bakkesmod');
  fs.mkdirSync(path.join(bakkes, 'cfg'), { recursive: true });
  fs.mkdirSync(path.join(bakkes, 'data'), { recursive: true });
  fs.mkdirSync(path.join(bakkes, 'plugins'), { recursive: true });
  const dll = path.join(wurzel, 'ultimatereplays.dll');
  fs.writeFileSync(dll, 'neu');
  const logs = [];
  return { wurzel, bakkes, dll, logs, log: (m) => logs.push(m), lies: (...p) => fs.readFileSync(path.join(bakkes, ...p), 'utf8') };
}
const alle = [...BEFEHLE, ...HUB_FEHLT];

test('a fresh BakkesMod gets the plugin, the line to load it and the commands', (t) => {
  const o = ordner(t);
  fs.writeFileSync(path.join(o.bakkes, 'cfg', 'plugins.cfg'), 'plugin load rlcareermode\nplugin load rconplugin\nwriteplugins\n');
  fs.writeFileSync(path.join(o.bakkes, 'data', 'rcon_commands.cfg'), 'rlcareer_arm\nrlcareer_locker\n');
  const hub = { RCON_COMMANDS: ['rlcareer_arm', 'rlcareer_locker'] };
  const ziel = path.join(o.wurzel, 'bakkesmod.json');
  const r = einrichten({ fs, path, bakkes: o.bakkes, dll: o.dll, hub, ziel, log: o.log });
  assert.equal(r.ok, true);
  assert.equal(r.dll, 'neu');
  assert.equal(o.lies('plugins', 'ultimatereplays.dll'), 'neu');
  assert.equal(o.lies('cfg', 'plugins.cfg'), 'plugin load rlcareermode\nplugin load rconplugin\nplugin load ultimatereplays\nwriteplugins\n', 'before writeplugins, like the hub');
  assert.deepEqual(o.lies('data', 'rcon_commands.cfg').trim().split('\n'), ['rlcareer_arm', 'rlcareer_locker', ...alle]);
  assert.deepEqual(hub.RCON_COMMANDS, ['rlcareer_arm', 'rlcareer_locker', ...alle], 'the same array, so the repair of the hub keeps them');
  assert.deepEqual(JSON.parse(fs.readFileSync(ziel, 'utf8')), { ordner: o.bakkes });
});

test('the "bind" that 0.7.0 allowed is taken back, one from somewhere else stays', (t) => {
  const o = ordner(t), liste = path.join(o.bakkes, 'data', 'rcon_commands.cfg');
  const lauf = (zeilen) => { fs.writeFileSync(liste, zeilen.join('\n')); einrichten({ fs, path, bakkes: o.bakkes, dll: o.dll, hub: { RCON_COMMANDS: [] }, log: o.log }); return o.lies('data', 'rcon_commands.cfg').trim().split('\n'); };
  assert.deepEqual(lauf(['rlcareer_arm', ...alle, 'bind']), ['rlcareer_arm', ...alle]);
  assert.deepEqual(lauf(['bind', 'rlcareer_arm', ...alle]), ['bind', 'rlcareer_arm', ...alle]);
});

test('a second run changes nothing', (t) => {
  const o = ordner(t), hub = { RCON_COMMANDS: [] };
  einrichten({ fs, path, bakkes: o.bakkes, dll: o.dll, hub, log: o.log });
  const vorher = ['cfg/plugins.cfg', 'data/rcon_commands.cfg'].map((p) => [p, fs.statSync(path.join(o.bakkes, p)).mtimeMs, o.lies(p)]);
  const r = einrichten({ fs, path, bakkes: o.bakkes, dll: o.dll, hub, log: o.log });
  assert.equal(r.dll, 'gleich');
  assert.equal(r.cfg, false);
  assert.deepEqual(r.liste, []);
  for (const [p, zeit, inhalt] of vorher) { assert.equal(fs.statSync(path.join(o.bakkes, p)).mtimeMs, zeit, p); assert.equal(o.lies(p), inhalt); }
  assert.equal(hub.RCON_COMMANDS.length, alle.length);
});

test('an old plugin is replaced, a locked one is tried again later', (t) => {
  const o = ordner(t), ziel = path.join(o.bakkes, 'plugins', 'ultimatereplays.dll');
  fs.writeFileSync(ziel, 'alt');
  assert.equal(einrichten({ fs, path, bakkes: o.bakkes, dll: o.dll, log: o.log }).dll, 'neu');
  assert.equal(o.lies('plugins', 'ultimatereplays.dll'), 'neu');
  fs.writeFileSync(o.dll, 'neuer');
  const gesperrt = { ...fs, renameSync: (a, b) => { if (b === ziel) throw Object.assign(new Error('busy'), { code: 'EBUSY' }); return fs.renameSync(a, b); } };
  const r = einrichten({ fs: gesperrt, path, bakkes: o.bakkes, dll: o.dll, log: o.log });
  assert.equal(r.dll, 'gesperrt');
  assert.equal(r.ok, true, 'the old one still runs');
  assert.equal(o.lies('plugins', 'ultimatereplays.dll'), 'neu');
  assert.deepEqual(fs.readdirSync(path.join(o.bakkes, 'plugins')), ['ultimatereplays.dll'], 'no half copy is left behind');
  assert.equal(einrichten({ fs, path, bakkes: o.bakkes, dll: o.dll, log: o.log }).dll, 'neu');
  assert.equal(o.lies('plugins', 'ultimatereplays.dll'), 'neuer');
});

test('foreign lines stay, an unload of ours is answered with a load after it', (t) => {
  const o = ordner(t);
  fs.writeFileSync(path.join(o.bakkes, 'cfg', 'plugins.cfg'), '// mine\r\nplugin load ultimatereplays\r\nplugin unload ultimatereplays\r\nplugin load other\r\n');
  einrichten({ fs, path, bakkes: o.bakkes, dll: o.dll, log: o.log });
  assert.equal(o.lies('cfg', 'plugins.cfg'), '// mine\nplugin load ultimatereplays\nplugin unload ultimatereplays\nplugin load other\nplugin load ultimatereplays\n');
});

test('an unload after writeplugins is answered once, not at every check', (t) => {
  const o = ordner(t), cfg = path.join(o.bakkes, 'cfg', 'plugins.cfg');
  fs.writeFileSync(cfg, 'plugin load rlcareermode\nwriteplugins\nplugin unload ultimatereplays\n');
  for (let i = 0; i < 3; i++) einrichten({ fs, path, bakkes: o.bakkes, dll: o.dll, log: o.log });
  assert.equal(o.lies('cfg', 'plugins.cfg'), 'plugin load rlcareermode\nwriteplugins\nplugin unload ultimatereplays\nplugin load ultimatereplays\n');
});

test('without BakkesMod, or without the plugin in the addon, nothing breaks', (t) => {
  const o = ordner(t);
  assert.deepEqual(einrichten({ fs, path, bakkes: null, dll: o.dll, log: o.log }), { ok: false, grund: 'no BakkesMod' });
  assert.deepEqual(einrichten({ fs, path, bakkes: path.join(o.wurzel, 'fehlt'), dll: o.dll, log: o.log }), { ok: false, grund: 'no BakkesMod' });
  fs.rmSync(o.dll);
  const r = einrichten({ fs, path, bakkes: o.bakkes, dll: o.dll, log: o.log });
  assert.equal(r.dll, 'fehlt');
  assert.equal(fs.existsSync(path.join(o.bakkes, 'cfg', 'plugins.cfg')), false, 'no line for a plugin that is not there');
  assert.deepEqual(o.lies('data', 'rcon_commands.cfg').trim().split('\n'), alle, 'the commands of the hub are fixed anyway');
});

test('a config file that cannot be read right now is left alone, not emptied', (t) => {
  const o = ordner(t);
  fs.writeFileSync(path.join(o.bakkes, 'cfg', 'plugins.cfg'), 'plugin load rlcareermode\nplugin load andere\nwriteplugins\n');
  fs.writeFileSync(path.join(o.bakkes, 'data', 'rcon_commands.cfg'), 'rlcareer_arm\nanderes_tool\n');
  const vorher = [o.lies('cfg', 'plugins.cfg'), o.lies('data', 'rcon_commands.cfg')];
  const busy = { ...fs, readFileSync: (d, ...r) => (/\.cfg$/.test(String(d)) ? (() => { throw Object.assign(new Error('busy'), { code: 'EBUSY' }); })() : fs.readFileSync(d, ...r)) };
  assert.throws(() => einrichten({ fs: busy, path, bakkes: o.bakkes, dll: o.dll, log: o.log }), /busy/, 'this round is skipped, the next one tries again');
  assert.deepEqual([o.lies('cfg', 'plugins.cfg'), o.lies('data', 'rcon_commands.cfg')], vorher);
});
