'use strict';
// Closes Rocket League after every series (W-0024). The hub does that itself (closeGameAfterSeries in its main.js,
// 0.2.0-beta.38): 3 to 7 seconds after the result it sends "exit" and some seconds later kills what is left. But it
// gives up without a word when no career is loaded any more, and leaving the result screen of Kick Off or training
// unloads it. So the add-on looks after every series whether the game is gone, and closes it when the hub did not.

const EXIT = ['rcon_refresh_allowed', 'unreal_command "exit"'];
const TAKT_MS = 2000;
const HUB_MS = 8000; // the hub's own exit comes within 7 seconds
const ENDE_MS = 20000; // Rocket League takes 10 to 28 seconds to close, most of it after its window is gone

function aktivieren({ engine, rcon, cp, kurtine, boards, path, bakkes, beenden, log = () => {}, warte = (ms) => new Promise((f) => setTimeout(f, ms)) }) {
  for (const [name, f] of Object.entries({ applyUserResult: engine && engine.applyUserResult, botDifficultyFor: engine && engine.botDifficultyFor, 'rcon.send': rcon && rcon.send, 'rcon.readConfig': rcon && rcon.readConfig })) {
    if (typeof f !== 'function') throw new Error(`${name} is missing in this hub version`);
  }
  const { applyUserResult, botDifficultyFor } = engine, { send } = rcon;
  let lauf = 0; // the series being closed; a new match or a new series counts on and so ends the old round
  let offen = false, exit = false; // the game may still be open; an "exit" is on its way

  const versuch = (f) => { try { f(); } catch (e) { log(`Game closes: ${e.message}`); } };
  // taskkill fails when there is nothing to end, which is fine.
  const toeten = (...args) => { try { cp.execFileSync('taskkill', ['/F', ...args], { stdio: 'ignore', windowsHide: true }); } catch { /* gone already */ } };
  const spielToeten = () => toeten('/IM', 'RocketLeague.exe'), botsToeten = () => toeten('/T', '/IM', 'RLBotServer.exe');
  // true, false, or null when Windows could not say.
  const laeuft = () => new Promise((fertig) => cp.execFile('tasklist', ['/FI', 'IMAGENAME eq RocketLeague.exe', '/NH'], { windowsHide: true }, (e, raus) => fertig(e ? null : /RocketLeague\.exe/i.test(String(raus)))));

  async function schliessen() {
    const nr = ++lauf;
    offen = true;
    exit = false;
    for (let seit = TAKT_MS, seitExit = 0; ; seit += TAKT_MS) {
      await warte(TAKT_MS);
      const da = nr === lauf && await laeuft();
      if (nr !== lauf) return;
      if (da === false) break;
      if (exit) {
        seitExit += TAKT_MS;
        if (seitExit < ENDE_MS) continue;
        log('Game closes: it did not react, ended');
        spielToeten();
        break;
      }
      if (seit < HUB_MS) continue;
      log('Game closes: the hub left it open after the series, closing it');
      const b = bakkes();
      exit = true;
      try { await rcon.send(EXIT, { ...rcon.readConfig(path.join(b || '', 'cfg', 'config.cfg')), timeoutMs: 4000 }); } catch (e) { log(`Game closes: ${e.message}`); }
    }
    offen = false;
    // What the hub does after closing the game itself. Doing it twice changes nothing.
    botsToeten();
    versuch(() => boards && boards.cleanup('series over, game closed'));
    versuch(() => { const b = bakkes(); if (b && kurtine) kurtine.lower(path.join(b, 'data', 'rlcareermode', 'curtain')); });
    log('Game closes: closed after the series');
  }

  engine.applyUserResult = function (...a) {
    const r = applyUserResult.apply(this, a);
    if (r && r.seriesOver && !r.error && !r.alreadyPlayed) schliessen().catch((e) => log(`Game closes: ${e.message}`));
    return r;
  };

  rcon.send = function (befehle, ...rest) {
    if (offen && Array.isArray(befehle) && befehle.includes(EXIT[1])) exit = true;
    return send.call(this, befehle, ...rest);
  };

  // The hub asks for this once per match, right after it marked the match as started and before it looks for an open game.
  engine.botDifficultyFor = function (state, fx, ...rest) {
    if (offen && state && fx && state.pendingMatch === fx.id) {
      lauf++;
      offen = false;
      // The hub would load the match into the closing game and lose it.
      if (exit) { log('Game closes: a new match starts, the closing game is ended'); spielToeten(); }
    }
    return botDifficultyFor.call(this, state, fx, ...rest);
  };

  if (typeof beenden === 'function') beenden(() => { if (offen) { spielToeten(); botsToeten(); } });
  return { schliesst: () => offen };
}

module.exports = { aktivieren };
