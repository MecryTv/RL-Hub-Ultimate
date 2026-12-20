'use strict';
// Keeps Rocket League open after a series (W-0024). The hub ends every series, in the career, Kick Off and
// training alike, by sending "exit" to the game and then killing RLBotServer.exe and RocketLeague.exe
// (closeGameAfterSeries in its main.js, 0.2.0-beta.38). The player decides when to stop, so the add-on drops
// that "exit", lets those two kills pass by, takes the series card down itself, and ends the bot server once
// the player has closed the game. The bot server has to stay while the game is open: without it the hub takes
// the open game for one started by hand and refuses the next match.

const EXIT = /^unreal_command\s+"exit"$/;
const ZIELE = /^(RocketLeague|RLBotServer)\.exe$/i;
const FENSTER_MS = 30000; // the hub's kills follow its exit within about 20 seconds
const TAKT_MS = 5000;

function aktivieren({ rcon, cp, kurtine, fs, path, bakkes, matchDatei, log = () => {}, jetzt = Date.now, takt = setInterval, stopp = clearInterval }) {
  for (const [name, f] of Object.entries({ 'rcon.send': rcon && rcon.send, 'curtain.lower': kurtine && kurtine.lower })) {
    if (typeof f !== 'function') throw new Error(`${name} is missing in this hub version`);
  }
  const { send } = rcon, { execFileSync } = cp;
  let offenBis = 0, uhr = null;

  const aenderung = () => { try { return fs.statSync(matchDatei).mtimeMs; } catch { return 0; } };
  // true, false, or null when Windows could not say.
  const laeuft = (exe) => new Promise((fertig) => cp.execFile('tasklist', ['/FI', `IMAGENAME eq ${exe}`, '/NH'], { windowsHide: true }, (e, raus) => fertig(e ? null : String(raus).toLowerCase().includes(exe.toLowerCase()))));

  function beobachten() {
    if (uhr !== null) stopp(uhr);
    const seit = aenderung();
    const id = uhr = takt(async () => {
      if (await laeuft('RocketLeague.exe') !== false) return;
      stopp(id);
      if (uhr === id) uhr = null;
      // A new match wrote the hub's match file and uses the bot server.
      if (aenderung() !== seit || await laeuft('RLBotServer.exe') !== true) return;
      try { execFileSync('taskkill', ['/F', '/T', '/IM', 'RLBotServer.exe'], { stdio: 'ignore', windowsHide: true }); log('Game stays open: game closed, bot server ended'); } catch (e) { log(`Game stays open: ${e.message}`); }
    }, TAKT_MS);
  }

  rcon.send = function (befehle, ...rest) {
    if (!Array.isArray(befehle) || !befehle.some((b) => EXIT.test(b))) return send.call(this, befehle, ...rest);
    offenBis = jetzt() + FENSTER_MS;
    try {
      const b = bakkes();
      if (b) kurtine.lower(path.join(b, 'data', 'rlcareermode', 'curtain'));
    } catch (e) { log(`Game stays open, series card: ${e.message}`); }
    beobachten();
    log('Game stays open after the series');
    return Promise.resolve();
  };

  cp.execFileSync = function (datei, args, ...rest) {
    const ziel = /^taskkill(\.exe)?$/i.test(String(datei)) && Array.isArray(args) && args.find((a) => ZIELE.test(a));
    if (!ziel || jetzt() >= offenBis) return execFileSync.call(this, datei, args, ...rest);
    // The game is the hub's last kill after a series. Later ones, e.g. a restart for an event poster, go through.
    if (/^RocketLeague/i.test(ziel)) offenBis = 0;
    return null;
  };
}

module.exports = { aktivieren };
