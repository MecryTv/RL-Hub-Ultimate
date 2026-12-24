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

// One copy of the career in the hub's own format. To restore it, put it into the hub's "saves" folder.
function sicherung(ordner, state) {
  fs.mkdirSync(ordner, { recursive: true });
  const name = [(state.players.find((p) => p.id === state.userPlayerId) || {}).name, state.currentDate, new Date().toISOString().slice(0, 19)].join(' ').replace(/[^\p{L}\p{N} -]/gu, '-');
  const datei = path.join(ordner, `${name}.json`);
  fs.writeFileSync(`${datei}.neu`, JSON.stringify({ name: 'RL Hub Ultimate backup', state, savedAt: new Date().toISOString() }));
  fs.renameSync(`${datei}.neu`, datei);
}

// "teamfarbe" (team color) in hub-version.json becomes true once a real match on orange has been counted correctly.
// Until then it only runs in test matches, which set the color through RLHU_FARBE.
// The dev app has it on, so that it can be tested there before it is switched on for everyone.
const darfTeamfarbe = (version, { getestet, teamfarbe }, erzwungen, dev = false) => !!version && version === getestet && !!(teamfarbe || erzwungen || dev);
const marke = (installation, dev) => (dev ? 'Ultimate (Dev)' : installation?.art === 'erweiterung' ? '+ Ultimate' : 'RL Hub Ultimate');

function hubModul(name) {
  const ende = path.normalize(name).toLowerCase();
  const datei = Object.keys(Module._cache).find((k) => k.toLowerCase().endsWith(path.sep + ende));
  return datei && Module._cache[datei].loaded ? Module._cache[datei].exports : null;
}

// The folder of the hub itself.
function hubOrdner() {
  const ende = path.normalize('engine/league.js').toLowerCase(), datei = Object.keys(Module._cache).find((k) => k.toLowerCase().endsWith(path.sep + ende));
  return datei && path.dirname(path.dirname(datei));
}

// The hub also loads the same page invisibly for its match cards. Only the main window has "version", and only the cards between two games have "card".
const istKarte = (wc) => !wc.isDestroyed() && /renderer[\\/]index\.html\?.*\bcard=/.test(wc.getURL());
const istHauptfenster = (wc) => !wc.isDestroyed() && /renderer[\\/]index\.html\?.*\bversion=/.test(wc.getURL());

// ui.js, profil.js and all files named …-fenster.js each contain one function that is called in the hub window.
function fensterTeile(ordner, daten, ultimate = true) {
  const lies = (name) => fs.readFileSync(path.join(ordner, name), 'utf8');
  const modul = (name) => `(() => { const module = { exports: {} }; ${lies(name)}; return module.exports; })()`;
  // Every part has its own prefix for class names, otherwise their styles get in each other's way.
  const bausteine = (vorsilbe) => `(${lies('bausteine.js')})(${lies('sprachen.json')}, '${vorsilbe}')`;
  const partie = (nurKarte) => `(${lies('partie-fenster.js')})({ regeln: ${modul('regeln.js')}, spielerkarte: ${modul('spielerkarte.js')}.spielerkarte, nurKarte: ${nurKarte} })`;
  return {
    karte: ultimate ? partie(true) : null,
    css: ['ui', 'profil', 'ultimate', 'mans', 'liga', 'sponsoren', 'kanal', 'wiki', 'replays', 'presse', 'training'].map((name) => lies(`${name}.css`)).join(''),
    skripte: [
      `(${lies('ui.js')})(${JSON.stringify(daten)})`,
      `(${lies('profil.js')})({ karriere: ${modul('karriere.js')}, bausteine: ${bausteine('rlhu-')} })`,
      // The training tile on the start screen (W-0023); it only shows once the main process sends the training's data.
      `(${lies('training-fenster.js')})({ werte: ${modul('training-werte.js')}, embleme: ${modul('training-embleme.js')}, auswertung: ${modul('training-auswertung.js')}, mehr: ${modul('training-mehr.js')}, seiten: ${lies('training-seiten.js')}, mehrSeiten: ${lies('training-mehr-seiten.js')}, bausteine: ${bausteine('rlhu-t-')} })`,
      // Only together with their part in the main process.
      ...(ultimate ? [
        partie(false),
        // Before the tab, which shows the page only if it is there.
        `(${lies('wiki-fenster.js')})({ wiki: ${modul('wiki.js')}, regeln: ${modul('regeln.js')}, bausteine: ${bausteine('rlhu-w-')} })`,
        `(() => { const regeln = ${modul('regeln.js')}; (${lies('ultimate-fenster.js')})({ regeln, bausteine: ${bausteine('rlhu-u-')}, seiten: { mans: [${lies('mans-fenster.js')}, ${modul('mans.js')}(regeln)], liga: [${lies('liga-fenster.js')}, ${modul('liga.js')}(regeln)] } }); })()`,
        `(() => { const regeln = ${modul('regeln.js')}, { MARKEN, VORTEIL } = ${modul('marken.js')}; (${lies('sponsoren-fenster.js')})({ regeln, partner: ${modul('partner.js')}(regeln, MARKEN), sponsoren: ${modul('sponsoren.js')}(regeln, MARKEN), marken: MARKEN, vorteil: VORTEIL, bausteine: ${bausteine('rlhu-u-')} }); })()`,
        `(() => { const regeln = ${modul('regeln.js')}, leute = ${modul('leute.js')}; (${lies('kanal-fenster.js')})({ regeln, kanal: ${modul('kanal.js')}(regeln, leute.LEUTE), leute, bausteine: ${bausteine('rlhu-u-')} }); })()`,
        // Adds the tab Replays to the profile window.
        `(${lies('replays-fenster.js')})({ werte: ${modul('replays-werte.js')}, bausteine: ${bausteine('rlhu-r-')} })`,
        // Press conference over the hub, after finals, rival games and streaks.
        `(${lies('presse-fenster.js')})({ presse: ${modul('presse.js')}(${modul('regeln.js')}), bausteine: ${bausteine('rlhu-p-')} })`,
      ] : []),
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

function fensterErweitern(ordner, daten, ultimate, name, log) {
  const { app, BrowserWindow } = require('electron');
  const { css, skripte, karte } = fensterTeile(ordner, daten, ultimate);
  const einhaengen = (win) => {
    const wc = win.webContents;
    const laden = () => {
      if (!istHauptfenster(wc)) return;
      if (name) { umbenennen(win, name); name = null; }
      wc.insertCSS(css).catch(() => {});
      for (const js of skripte) wc.executeJavaScript(`${js};0`).catch((e) => log(`Hub window: ${e.message}`));
    };
    wc.on('did-finish-load', laden);
    // Before the hub looks whether the card is ready.
    if (karte) wc.on('dom-ready', () => { if (istKarte(wc)) wc.executeJavaScript(`${karte};0`).catch((e) => log(`Match card: ${e.message}`)); });
    if (!wc.isLoading()) laden();
  };
  BrowserWindow.getAllWindows().forEach(einhaengen);
  app.on('browser-window-created', (_e, win) => einhaengen(win));
}

// Finds the main window, now or as soon as it exists.
function mitHauptfenster(f) {
  const { app, BrowserWindow } = require('electron');
  let fertig = false;
  const pruefe = (win) => { if (!fertig && istHauptfenster(win.webContents)) { fertig = true; f(win); } };
  const einhaengen = (win) => { pruefe(win); win.webContents.on('did-finish-load', () => pruefe(win)); };
  BrowserWindow.getAllWindows().forEach(einhaengen);
  app.on('browser-window-created', (_e, win) => einhaengen(win));
}

// Rocket League for "watch in game": is it running, and if not, start it the way the hub starts it for its own menu
// (the exe without anticheat, so that BakkesMod can join). Steam only for now. starten gives a reason when it cannot.
function spielStarter(app, log) {
  const { execFileSync, spawn } = require('child_process');
  const laeuft = (exe) => { try { return execFileSync('tasklist', ['/FI', `IMAGENAME eq ${exe}`, '/NH'], { windowsHide: true, encoding: 'utf8' }).toLowerCase().includes(exe.toLowerCase()); } catch { return false; } };
  return {
    laeuft: () => laeuft('RocketLeague.exe'),
    starten: () => {
      try {
        const finden = hubModul('setup/discover.js'), starter = hubModul('setup/game-launch.js');
        const wahl = jsonLesen(path.join(app.getPath('userData'), 'platform.json')) || {}, rl = wahl.exe ? wahl : finden.rocketLeague();
        if (!rl || !rl.exe || !fs.existsSync(rl.exe)) return 'Rocket League was not found.';
        if ((wahl.platform || rl.platform) !== 'steam') return 'Start Rocket League from the hub first, as for a match. Then the replay opens there.';
        if (!laeuft('steam.exe')) return 'Start Steam first.';
        // BakkesMod has to run before the game starts, otherwise it does not join it (first test: both in the same second, no BakkesMod).
        const bm = finden.bakkesModExe && finden.bakkesModExe(), bmStarten = bm && fs.existsSync(bm) && !laeuft('BakkesMod.exe');
        if (bmStarten) spawn(bm, [], { cwd: path.dirname(bm), detached: true, stdio: 'ignore' }).unref();
        const los = () => starter.startGameVerbatim(rl.exe, `${starter.rlbotGameArgs()} ${starter.QUIET_ARGS}`, { env: starter.steamGameEnv() }).catch((e) => log(`Replays, starting Rocket League: ${e.message}`));
        if (bmStarten) setTimeout(los, 6000); else los();
        log('Replays: starting Rocket League for watching');
        return null;
      } catch (e) { log(`Replays, starting Rocket League: ${e.message}`); return 'Start Rocket League from the hub first, as for a match. Then the replay opens there.'; }
    },
  };
}

function sparsamStarten(exe, engine, { getestet, messen }, log) {
  const { app } = require('electron');
  const stand = () => { const m = app.getAppMetrics(); return `${Math.round(m.reduce((n, p) => n + p.memory.workingSetSize, 0) / 1024)} MB in ${m.length} processes`; };
  const { merken, waechter } = require('./sparsam.js');
  // What these values depend on has only been checked for this version.
  if (getestet) merken(engine);
  require('v8').setFlagsFromString('--expose-gc');
  const gc = require('vm').runInNewContext('gc');
  // Thorough, takes about 15 ms in the main process and 30 ms in the window. The normal one hardly gives anything back to Windows.
  const ALLES = { type: 'major', execution: 'sync', flavor: 'last-resort' };
  mitHauptfenster((win) => {
    const w = waechter({
      fenster: win, log,
      // Only the hub's own processes, not the game, the bots or BakkesMod.
      pids: () => [process.pid, ...app.getAppMetrics().map((m) => m.pid).filter((pid) => pid !== process.pid)],
      // In the project folder there is no EXE, then the hub only tidies up by itself.
      zurueck: (an, pids) => {
        if (messen) { log(`Hub ${an ? 'in the background' : 'back in front'}: ${stand()}`); setTimeout(() => log(`Three seconds later: ${stand()}`), 3000).unref(); }
        if (fs.existsSync(exe)) require('child_process').spawn(exe, ['--sparen', an ? 'an' : 'aus', ...pids.map(String)], { stdio: 'ignore', windowsHide: true }).on('error', (e) => log(`Saving memory: ${e.message}`));
      },
      // The window only has a gc function if the EXE has started the hub (src/anhaengen.rs).
      aufraeumen: () => { gc(ALLES); if (!win.isDestroyed()) win.webContents.executeJavaScript(`typeof gc === 'function' && gc(${JSON.stringify(ALLES)});0`).catch(() => {}); },
    });
    // The hub answers every click with a complete set of fresh data. That is when memory piles up.
    const { duelsView } = engine;
    engine.duelsView = function (...a) { w.aktiv(); return duelsView.apply(this, a); };
  });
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
  let ultimate = false;
  const bakkes = () => { try { return hubModul('setup/discover.js').bakkesModDir() || null; } catch { return null; } };
  let ende = null; // closing the game after a series, once it is switched on below
  const replays = require('./replays.js').erstelle({ fs, path, bakkes, ziel: path.join(app.getPath('userData'), 'rl-hub-ultimate', 'replays'), root: path.join(app.getPath('documents'), 'RL Career Replays'), rcon: hubModul('setup/rcon.js'), log, spiel: { ...spielStarter(app, log), schliesst: () => !!ende && ende.schliesst() } });
  funktionen([
    ['Ultimate tab', () => {
      const hub = hubOrdner(), bilder = hub && require('./spielerbilder.js').erstelle({ fs, fotos: path.join(hub, 'renderer', 'players'), ziel: path.join(app.getPath('temp'), 'rl-hub-ultimate', 'cards'), engine: hubModul('engine/league.js') });
      if (bilder) bilder.aufraeumen();
      require('./ultimate.js').aktivieren({
        engine: hubModul('engine/league.js'), talk: hubModul('engine/team-talk.js'), kickoffCalls: hubModul('engine/kickoff-calls.js'), scorebug: hubModul('setup/scorebug.js'), rcon: hubModul('setup/rcon.js'), bilder, i18n: hubModul('renderer/i18n.js'),
        worte: jsonLesen(path.join(ordner, 'sprachen.json')) || {}, version, log,
        sichern: (state) => sicherung(path.join(dev ? path.dirname(dev) : wurzel, 'backups'), state),
        replays, dev: !!dev,
      });
      ultimate = true;
    }],
    ['Replays plugin', () => require('./plugin.js').aktivieren({ fs, path, bakkes, dll: path.join(ordner, 'ultimatereplays.dll'), hub: hubModul('setup/bakkes.js'), ziel: installation && path.join(wurzel, 'bakkesmod.json'), log })],
    // The training mode (W-0023).
    ['Training', () => {
      const daten = require('./training-daten.js').erstelle({ fs, path, datei: path.join(app.getPath('userData'), 'rl-hub-ultimate', 'training.json') });
      // Our crests where the hub keeps its own art, so it shows them like a club's ("custom:<id>").
      require('./training-teams.js').wappenAblegen({ fs, path, quelle: ordner, ziel: path.join(app.getPath('userData'), 'custom-art') });
      // The hub loads this one only when the first match starts, so it may not be there yet.
      const playerBots = { playerStrength: (...a) => (hubModul('setup/player-bots.js') || require(path.join(hubOrdner(), 'setup', 'player-bots.js'))).playerStrength(...a) };
      let senden = () => {};
      const kanal = require('./training.js').aktivieren({ kickoff: hubModul('engine/kickoff.js'), engine: hubModul('engine/league.js'), scorebug: hubModul('setup/scorebug.js'), titles: hubModul('engine/titles.js'), playerBots, i18n: hubModul('renderer/i18n.js'), worte: jsonLesen(path.join(ordner, 'sprachen.json')) || {}, daten, fenster: { senden: (x) => senden(x) },
        rcon: hubModul('setup/rcon.js'), aufnahmen: require('./training-aufnahmen.js').erstelle({ fs, path, bakkes, auswerten: require('./replays.js').auswerten, log }), zeigen: replays.zeigen, log });
      mitHauptfenster((win) => {
        const wc = win.webContents;
        senden = (x) => { if (!wc.isDestroyed()) wc.executeJavaScript(`window.__rlhuTraining && window.__rlhuTraining(${JSON.stringify(x)})`).catch(() => {}); };
        // Electron passes the text as the third argument or, in newer versions, on the event.
        wc.on('console-message', (e, _level, text) => kanal.empfangen(typeof text === 'string' ? text : e && e.message));
      });
    }],
    ['Profile and label', () => fensterErweitern(ordner, { marke: marke(installation, dev), dev: !!dev }, ultimate, eigenerName(ordner, installation, exe, dev), log)],
    // During development there is no installation and so nothing to update.
    ...(installation ? [['Updater', () => updaterStarten(installation.version, exe, log)]] : []),
    ['Saving memory', () => sparsamStarten(dev || exe, hubModul('engine/league.js'), { getestet: version === stand.getestet, messen: !!dev }, log)],
    ['Coach prices', () => require('./trainer.js').aktivieren({ engine: hubModul('engine/league.js') })],
    ['Titles', () => require('./titel.js').aktivieren({ engine: hubModul('engine/league.js'), titles: hubModul('engine/titles.js'), log })],
    // Closes Rocket League after a series when the hub leaves it open (W-0024).
    ['Game closes', () => { ende = require('./spiel-schliessen.js').aktivieren({
      engine: hubModul('engine/league.js'), rcon: hubModul('setup/rcon.js'), cp: require('child_process'), kurtine: hubModul('setup/curtain.js'), boards: hubModul('boards.js') || hubModul('boards/index.js'),
      path, bakkes, beenden: (f) => app.on('will-quit', f), log,
    }); }],
    ['Team color', () => {
      if (!darfTeamfarbe(version, stand, erzwungen, !!dev)) throw new Error(version === stand.getestet ? 'waiting for the test match' : 'this hub version has not been tested yet');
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

module.exports = { attach, funktionen, darfTeamfarbe, protokoll, marke, eigenerName, sicherung, fensterTeile };
