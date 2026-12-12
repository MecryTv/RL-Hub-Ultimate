'use strict';
// Einstieg im Hauptprozess des Hubs. RL Hub Ultimate.exe lädt diese Datei über den Inspector.
const fs = require('fs');
const path = require('path');
const Module = require('module');

const jsonLesen = (datei) => { try { return JSON.parse(fs.readFileSync(datei, 'utf8')); } catch { return null; } };

function protokoll(datei) {
  try {
    if (fs.statSync(datei).size > 1024 * 1024) fs.writeFileSync(datei, fs.readFileSync(datei, 'utf8').slice(-200000));
  } catch { /* beim ersten Start gibt es noch keins */ }
  return (text) => { try { fs.appendFileSync(datei, `${new Date().toISOString()} ${text}\n`); } catch { /* ohne Schreibrecht eben ohne Protokoll */ } };
}

// Jede Funktion einzeln: Fehlt eine Stelle im Hub, fällt nur diese aus.
function funktionen(liste, log) {
  for (const [name, an] of liste) {
    try { an(); log(`${name} ist an`); } catch (e) { log(`${name} ist aus: ${e.message}`); }
  }
}

// "teamfarbe" in hub-version.json wird erst wahr, wenn ein echtes Match auf Orange richtig gezählt wurde.
// Bis dahin läuft sie nur im Testmatch, das die Farbe über RLHU_FARBE vorgibt.
const darfTeamfarbe = (version, { getestet, teamfarbe }, erzwungen) => !!version && version === getestet && !!(teamfarbe || erzwungen);
const marke = (installation) => (installation?.art === 'erweiterung' ? '+ Ultimate' : 'RL Hub Ultimate');

function hubModul(name) {
  const ende = path.normalize(name).toLowerCase();
  const datei = Object.keys(Module._cache).find((k) => k.toLowerCase().endsWith(path.sep + ende));
  return datei && Module._cache[datei].loaded ? Module._cache[datei].exports : null;
}

// Der Hub lädt dieselbe Seite auch unsichtbar für seine Match-Karten. Nur das Hauptfenster hat "version".
const istHauptfenster = (wc) => !wc.isDestroyed() && /renderer[\\/]index\.html\?.*\bversion=/.test(wc.getURL());

// ui.js und profil.js enthalten je eine Funktion, die im Hub-Fenster aufgerufen wird.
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

// Bei der Vollinstallation heißt das Fenster RL Hub Ultimate, auch in der Taskleiste.
function umbenennen(win, ordner, exe) {
  win.on('page-title-updated', (e) => e.preventDefault());
  win.setTitle('RL Hub Ultimate');
  win.setIcon(path.join(ordner, 'icon.ico'));
  win.setAppDetails({ appId: 'MecryTv.RLHubUltimate', appIconPath: exe, appIconIndex: 0, relaunchCommand: `"${exe}"`, relaunchDisplayName: 'RL Hub Ultimate' });
}

function fensterErweitern(ordner, daten, eigenerName, log) {
  const { app, BrowserWindow } = require('electron');
  const { css, skripte } = fensterTeile(ordner, daten);
  const einhaengen = (win) => {
    const wc = win.webContents;
    const laden = () => {
      if (!istHauptfenster(wc)) return;
      if (eigenerName) { eigenerName(win); eigenerName = null; }
      wc.insertCSS(css).catch(() => {});
      for (const js of skripte) wc.executeJavaScript(`${js};0`).catch((e) => log(`Hub-Fenster: ${e.message}`));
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
  log(`Hub ${version}, getestet mit ${stand.getestet}`);
  funktionen([
    ['Profil und Kennzeichnung', () => fensterErweitern(ordner, { marke: marke(installation) }, installation?.art === 'voll' && ((win) => umbenennen(win, ordner, exe)), log)],
    // Beim Entwickeln gibt es keine Installation und damit nichts zu aktualisieren.
    ...(installation ? [['Updater', () => updaterStarten(installation.version, exe, log)]] : []),
    ['Titel', () => require('./titel.js').aktivieren({ engine: hubModul('engine/league.js'), titles: hubModul('engine/titles.js'), log })],
    ['Teamfarbe', () => {
      if (!darfTeamfarbe(version, stand, erzwungen)) throw new Error(version === stand.getestet ? 'wartet auf das Testmatch' : 'diese Hub-Version ist noch nicht getestet');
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
  if (globalThis.__rlHubUltimate) return 'schon da';
  globalThis.__rlHubUltimate = true;
  const log = protokoll(path.join(ordner, '..', 'log.txt'));
  setTimeout(() => require('inspector').close(), 1000).unref();
  // Der Hub lädt seine Module erst nach seinem eigenen Startfenster, dann aber alle in einem Zug.
  const warten = setInterval(() => {
    if (!hubModul('engine/league.js')) return;
    clearInterval(warten);
    try { start(ordner, log); } catch (e) { log(`Start fehlgeschlagen: ${e.stack}`); }
  }, 200);
  warten.unref();
  return 'ok';
}

module.exports = { attach, funktionen, darfTeamfarbe, protokoll, marke, fensterTeile };
