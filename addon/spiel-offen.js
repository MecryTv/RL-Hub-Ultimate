'use strict';
// Keeps Rocket League open after a series (W-0024). The hub ends every series, in the career, Kick Off and
// training alike, by sending "exit" to the game and then killing RLBotServer.exe and RocketLeague.exe
// (closeGameAfterSeries in its main.js, 0.2.0-beta.38). The player decides when to stop, so the add-on drops
// that "exit", lets those two kills pass by, takes the series card down itself, and ends the bot server once
// the player has closed the game. The bot server has to stay while the game is open: without it the hub takes
// the open game for one started by hand and refuses the next match.
// With the game open, the hub's waiting runs to its end (about 25 s) and then cleans up the arena posters and
// lowers the curtain. If the next match has started by then, those two calls belong to the old series and are
// skipped once.

const EXIT = /^unreal_command\s+"exit"$/;
const ZIELE = /^(RocketLeague|RLBotServer)\.exe$/i;
const FENSTER_MS = 30000; // the hub's kills follow its exit within about 20 seconds
const SPAET_MS = 60000; // and its late cleanup within about 30
const TAKT_MS = 5000;

function aktivieren({ rcon, cp, kurtine, boards, fs, path, bakkes, matchDatei, dev = false, beenden, log = () => {}, jetzt = Date.now, takt = setInterval, stopp = clearInterval }) {
  if (!dev) throw new Error('only in the dev app until the play test');
  for (const [name, f] of Object.entries({ 'rcon.send': rcon && rcon.send, 'curtain.lower': kurtine && kurtine.lower })) {
    if (typeof f !== 'function') throw new Error(`${name} is missing in this hub version`);
  }
  const { send } = rcon, { execFileSync } = cp, { lower } = kurtine;
  let offenBis = 0, uhr = null, seit = null, spaetBis = 0;
  const spaet = { lower: false, cleanup: false };

  const aenderung = () => { try { return fs.statSync(matchDatei).mtimeMs; } catch { return 0; } };
  const neuesMatch = () => seit != null && aenderung() !== seit;
  // true, false, or null when Windows could not say.
  const laeuft = (exe) => new Promise((fertig) => cp.execFile('tasklist', ['/FI', `IMAGENAME eq ${exe}`, '/NH'], { windowsHide: true }, (e, raus) => fertig(e ? null : String(raus).toLowerCase().includes(exe.toLowerCase()))));

  function beobachten() {
    if (uhr !== null) stopp(uhr);
    const id = uhr = takt(async () => {
      if (await laeuft('RocketLeague.exe') !== false) return;
      stopp(id);
      if (uhr === id) uhr = null;
      // A new match wrote the hub's match file and uses the bot server.
      if (neuesMatch() || await laeuft('RLBotServer.exe') !== true) return;
      try { execFileSync('taskkill', ['/F', '/T', '/IM', 'RLBotServer.exe'], { stdio: 'ignore', windowsHide: true }); log('Game stays open: game closed, bot server ended'); } catch (e) { log(`Game stays open: ${e.message}`); }
    }, TAKT_MS);
  }

  rcon.send = function (befehle, ...rest) {
    if (!Array.isArray(befehle) || !befehle.some((b) => EXIT.test(b))) return send.call(this, befehle, ...rest);
    offenBis = jetzt() + FENSTER_MS;
    spaetBis = jetzt() + SPAET_MS;
    spaet.lower = spaet.cleanup = true;
    seit = aenderung();
    try {
      const b = bakkes();
      if (b) lower.call(kurtine, path.join(b, 'data', 'rlcareermode', 'curtain'));
    } catch (e) { log(`Game stays open, series card: ${e.message}`); }
    beobachten();
    log('Game stays open after the series');
    return Promise.resolve();
  };

  // The hub's late call of the old series: skipped once when a new match has started since, otherwise it runs.
  const einmal = (art, f) => function (...a) {
    if (spaet[art] && jetzt() < spaetBis) {
      spaet[art] = false;
      if (neuesMatch()) { log(`Game stays open: the old series' ${art} left the new match alone`); return false; }
    }
    return f.apply(this, a);
  };
  kurtine.lower = einmal('lower', lower);
  if (boards && typeof boards.cleanup === 'function') boards.cleanup = einmal('cleanup', boards.cleanup);
  else log('Game stays open: no arena boards in this hub, their cleanup is not guarded');

  cp.execFileSync = function (datei, args, ...rest) {
    const ziel = /^taskkill(\.exe)?$/i.test(String(datei)) && Array.isArray(args) && args.find((a) => ZIELE.test(a));
    // A new match ends the moment: its own kills (an event poster restart, a cancel) must go through.
    if (!ziel || jetzt() >= offenBis || neuesMatch()) return execFileSync.call(this, datei, args, ...rest);
    // The game is the hub's last kill after a series.
    if (/^RocketLeague/i.test(ziel)) offenBis = 0;
    return null;
  };

  // The hub may close before the game; then a small helper outside it ends the bot server once the game is gone.
  // ponytail: it does not know about a hub started again meanwhile; a new match within that time loses its bot server.
  if (typeof beenden === 'function') {
    beenden(() => {
      if (uhr === null) return;
      try {
        cp.spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command',
          'Wait-Process -Name RocketLeague -ErrorAction SilentlyContinue; Stop-Process -Name RLBotServer -Force -ErrorAction SilentlyContinue'],
        { detached: true, stdio: 'ignore', windowsHide: true }).unref();
      } catch (e) { log(`Game stays open: ${e.message}`); }
    });
  }
}

module.exports = { aktivieren };
