'use strict';
// Entry point in the hub's main process. RL Hub Ultimate.exe loads this file through the inspector.
const fs = require('fs');
const path = require('path');
const Module = require('module');

const jsonLesen = (datei) => { try { return JSON.parse(fs.readFileSync(datei, 'utf8')); } catch { return null; } };

function protokoll(datei) {
  try {
    if (fs.statSync(datei).size > 1024 * 1024) fs.writeFileSync(datei, fs.readFileSync(datei, 'utf8').slice(-200000));
  } catch { /* there is none yet on the first start */ }
  return (text) => { try { fs.appendFileSync(datei, `${new Date().toISOString()} ${text}\n`); } catch { /* no write access, no log */ } };
}

// Each feature on its own: if something is missing in the hub, only that feature drops out.
function funktionen(liste, log) {
  for (const [name, an] of liste) {
    try { an(); log(`${name} is on`); } catch (e) { log(`${name} is off: ${e.message}`); }
  }
}

// "teamfarbe" (team color) in hub-version.json becomes true once a real match on orange has been counted correctly.
// Until then it only runs in test matches, which set the color through RLHU_FARBE.
const darfTeamfarbe = (version, { getestet, teamfarbe }, erzwungen) => !!version && version === getestet && !!(teamfarbe || erzwungen);
const marke = (installation, dev) => (dev ? 'Ultimate (Dev)' : installation?.art === 'erweiterung' ? '+ Ultimate' : 'RL Hub Ultimate');

function hubModul(name) {
  const ende = path.normalize(name).toLowerCase();
  const datei = Object.keys(Module._cache).find((k) => k.toLowerCase().endsWith(path.sep + ende));
  return datei && Module._cache[datei].loaded ? Module._cache[datei].exports : null;
}

// The hub also loads the same page invisibly for its match cards. Only the main window has "version".
const istHauptfenster = (wc) => !wc.isDestroyed() && /renderer[\\/]index\.html\?.*\bversion=/.test(wc.getURL());

// ui.js and profil.js each contain one function that is called in the hub window.
function fensterTeile(ordner, daten) {
  const lies = (name) => fs.readFileSync(path.join(ordner, name), 'utf8');
  return {
    css: lies('ui.css') + lies('profil.css'),
    skripte: [
      `(${lies('ui.js')})(${JSON.stringify(daten)})`,
      `(${lies('profil.js')})({ karriere: (() => { const module = { exports: {} }; ${lies('karriere.js')}; return module.exports; })(), worte: ${lies('sprachen.json')} })`,
    ],
  };
}

// With the full installation and in the dev app the window has its own name, in the taskbar too.
function umbenennen(win, { name, id, symbol, exe }) {
  win.on('page-title-updated', (e) => e.preventDefault());
  win.setTitle(name);
  win.setIcon(symbol);
  win.setAppDetails({ appId: id, appIconPath: symbol, appIconIndex: 0, relaunchCommand: `"${exe}"`, relaunchDisplayName: name });
}
function eigenerName(ordner, installation, exe, dev) {
  if (dev) return { name: 'RL Hub Ultimate (Dev)', id: 'MecryTv.RLHubUltimate.Dev', symbol: path.join(ordner, '..', 'assets', 'dev.ico'), exe: dev };
  return installation?.art === 'voll' ? { name: 'RL Hub Ultimate', id: 'MecryTv.RLHubUltimate', symbol: path.join(ordner, 'icon.ico'), exe } : null;
}

function fensterErweitern(ordner, daten, name, log) {
  const { app, BrowserWindow } = require('electron');
  const { css, skripte } = fensterTeile(ordner, daten);
  const einhaengen = (win) => {
    const wc = win.webContents;
    const laden = () => {
      if (!istHauptfenster(wc)) return;
      if (name) { umbenennen(win, name); name = null; }
      wc.insertCSS(css).catch(() => {});
      for (const js of skripte) wc.executeJavaScript(`${js};0`).catch((e) => log(`Hub window: ${e.message}`));
    };
    wc.on('did-finish-load', laden);
    if (!wc.isLoading()) laden();
  };
  BrowserWindow.getAllWindows().forEach(einhaengen);
  app.on('browser-window-created', (_e, win) => einhaengen(win));
}

function updaterStarten(version, exe, log) {
  const { app, BrowserWindow, net } = require('electron');
  require('./updater.js').aktivieren({
    version, log,
    holen: (url, o) => net.fetch(url, o),
    zeigen: (daten) => {
      const win = BrowserWindow.getAllWindows().find((w) => istHauptfenster(w.webContents));
      return win ? win.webContents.executeJavaScript(`window.__rlhuMeldung(${JSON.stringify(daten)})`) : null;
    },
    starten: () => new Promise((gut, schlecht) => {
      const kind = require('child_process').spawn(exe, ['--update'], { detached: true, stdio: 'ignore' });
      kind.once('error', schlecht).once('spawn', () => { kind.unref(); gut(); });
    }),
    beenden: () => app.quit(),
  });
}

function start(ordner, log) {
  const { app } = require('electron');
  const wurzel = path.join(ordner, '..');
  const version = app.getVersion();
  const installation = jsonLesen(path.join(wurzel, 'install.json'));
  const exe = path.join(wurzel, 'RL Hub Ultimate.exe');
  const stand = jsonLesen(path.join(ordner, 'hub-version.json')) || {};
  const erzwungen = process.env.RLHU_FARBE;
  const dev = process.env.RLHU_DEV; // path of the dev EXE (src/dev.rs)
  log(`Hub ${version}, tested with ${stand.getestet}`);
  funktionen([
    ['Profile and label', () => fensterErweitern(ordner, { marke: marke(installation, dev) }, eigenerName(ordner, installation, exe, dev), log)],
    // During development there is no installation and so nothing to update.
    ...(installation ? [['Updater', () => updaterStarten(installation.version, exe, log)]] : []),
    ['Titles', () => require('./titel.js').aktivieren({ engine: hubModul('engine/league.js'), titles: hubModul('engine/titles.js'), log })],
    ['Team color', () => {
      if (!darfTeamfarbe(version, stand, erzwungen)) throw new Error(version === stand.getestet ? 'waiting for the test match' : 'this hub version has not been tested yet');
      const bakkes = hubModul('setup/discover.js').bakkesModDir();
      require('./teamfarbe.js').aktivieren({
        engine: hubModul('engine/league.js'),
        presets: hubModul('setup/presets.js'),
        scorebug: hubModul('setup/scorebug.js'),
        fs,
        matchDatei: path.join(app.getPath('userData'), 'rlbot_match.json'),
        anstossDatei: bakkes && path.join(bakkes, 'data', 'rlcareermode', 'kickoff.json'),
        erzwungen,
        log,
      });
    }],
  ], log);
}

function attach({ ordner }) {
  if (globalThis.__rlHubUltimate) return 'already loaded';
  globalThis.__rlHubUltimate = true;
  const log = protokoll(path.join(ordner, '..', 'log.txt'));
  setTimeout(() => require('inspector').close(), 1000).unref();
  // The hub loads its modules only after its own splash screen, but then all in one go.
  const warten = setInterval(() => {
    if (!hubModul('engine/league.js')) return;
    clearInterval(warten);
    try { start(ordner, log); } catch (e) { log(`Start failed: ${e.stack}`); }
  }, 200);
  warten.unref();
  return 'ok';
}

module.exports = { attach, funktionen, darfTeamfarbe, protokoll, marke, eigenerName, fensterTeile };
