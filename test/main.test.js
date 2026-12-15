'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { attach, funktionen, darfTeamfarbe, protokoll, marke, eigenerName, sicherung } = require('../addon/main.js');

const temp = (t) => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'rlhu-'));
  t.after(() => fs.rmSync(ordner, { recursive: true, force: true }));
  return ordner;
};

test('a broken feature does not stop the next one', () => {
  const logs = [];
  let lief = false;
  funktionen([['Broken', () => { throw new Error('part missing'); }], ['Fine', () => { lief = true; }]], (m) => logs.push(m));
  assert.equal(lief, true);
  assert.deepEqual(logs, ['Broken is off: part missing', 'Fine is on']);
});

test('team color only with the tested hub version and only after the test match', () => {
  const frei = { getestet: '0.2.0-beta.38', teamfarbe: true };
  const gesperrt = { ...frei, teamfarbe: false };
  assert.equal(darfTeamfarbe('0.2.0-beta.38', frei), true);
  assert.equal(darfTeamfarbe('0.2.0-beta.39', frei), false);
  assert.equal(darfTeamfarbe(undefined, frei), false);
  assert.equal(darfTeamfarbe('0.2.0-beta.38', gesperrt), false);
  assert.equal(darfTeamfarbe('0.2.0-beta.38', gesperrt, 'orange'), true, 'the test match itself');
  assert.equal(darfTeamfarbe('0.2.0-beta.39', gesperrt, 'orange'), false);
  assert.equal(darfTeamfarbe('0.2.0-beta.38', {}), false);
  assert.equal(darfTeamfarbe('0.2.0-beta.38', gesperrt, undefined, true), true, 'the dev app tests it');
  assert.equal(darfTeamfarbe('0.2.0-beta.39', gesperrt, undefined, true), false, 'not with a hub version nobody tested');
});

test('loading twice does no harm', (t) => {
  const ordner = path.join(temp(t), 'addon');
  fs.mkdirSync(ordner);
  assert.equal(attach({ ordner }), 'ok');
  assert.equal(attach({ ordner }), 'already loaded');
});

test('the log is cut above 1 MB and keeps its end', (t) => {
  const datei = path.join(temp(t), 'log.txt');
  fs.writeFileSync(datei, 'a\n'.repeat(700000) + 'last line\n');
  protokoll(datei)('new');
  const text = fs.readFileSync(datei, 'utf8');
  assert.ok(text.length < 300000, String(text.length));
  assert.match(text, /last line\n.* new\n$/);
});

test('label depends on the installation type', () => {
  assert.equal(marke(null), 'RL Hub Ultimate');
  assert.equal(marke({ art: 'voll' }), 'RL Hub Ultimate');
  assert.equal(marke({ art: 'erweiterung' }), '+ Ultimate');
  assert.equal(marke(null, 'C:\\dev.exe'), 'Ultimate (Dev)');
});

test('own window name only with the full installation and in the dev app', () => {
  assert.equal(eigenerName('C:\\x\\addon', { art: 'erweiterung' }, 'C:\\x\\a.exe'), null);
  assert.equal(eigenerName('C:\\x\\addon', null, 'C:\\x\\a.exe'), null);
  assert.equal(eigenerName('C:\\x\\addon', { art: 'voll' }, 'C:\\x\\a.exe').name, 'RL Hub Ultimate');
  const dev = eigenerName('C:\\x\\addon', null, 'C:\\x\\a.exe', 'D:\\dev.exe');
  assert.deepEqual([dev.name, dev.exe, path.basename(dev.symbol)], ['RL Hub Ultimate (Dev)', 'D:\\dev.exe', 'dev.ico']);
});

test('the backup has the format of a hub save and a valid file name', (t) => {
  const ordner = path.join(temp(t), 'backups');
  const state = { userPlayerId: 1, currentDate: '2028-02-23', players: [{ id: 1, name: 'A/B:ü' }] };
  sicherung(ordner, state);
  const [datei, ...mehr] = fs.readdirSync(ordner);
  assert.deepEqual(mehr, []);
  assert.match(datei, /^A-B-ü 2028-02-23 .*\.json$/);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(ordner, datei), 'utf8')).state, state);
});
