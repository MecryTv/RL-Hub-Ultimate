'use strict';
// Installs the BakkesMod plugin ultimatereplays.dll and keeps it installed, the way the hub does it for its own plugin.
// Runs at every start of the hub and every ten minutes, so it also catches a BakkesMod that came later or was reinstalled.

const NAME = 'ultimatereplays';
const BEFEHLE = ['ultimatereplays_arm', 'ultimatereplays_play', 'ultimatereplays_status', 'ultimatereplays_reel'];
// Hub 0.2.0-beta.38 sends these, but forgets them in its list, so BakkesMod refuses them and no replay is ever kept.
const HUB_FEHLT = ['rlcareer_save_replays', 'rlcareer_replay_name'];
// Training matches free the career keys for the match and bind them back afterwards (W-0023). RCON only listens on this PC
// and with its password, but "bind" lets it put any command on a key; kept to this one command.
const TRAINING = ['bind'];
const ALLE = [...BEFEHLE, ...HUB_FEHLT, ...TRAINING];
const LADEN = new RegExp(`^\\s*plugin\\s+(load|unload)\\s+"?${NAME}"?\\s*(?://.*)?$`, 'i');

// Only a missing file counts as empty. A file that is busy right now is left alone until the next round, not rewritten with our lines only.
const zeilen = (fs, datei) => {
  try { return fs.readFileSync(datei, 'utf8').split(/\r?\n/).map((z) => z.replace(/\s+$/, '')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
};
const schreiben = (fs, path, datei, liste) => { fs.mkdirSync(path.dirname(datei), { recursive: true }); fs.writeFileSync(datei, `${liste.join('\n').replace(/\n+$/, '')}\n`); };
const gleich = (fs, a, b) => { try { return fs.readFileSync(a).equals(fs.readFileSync(b)); } catch { return false; } };

// Copies through a second file, so that a locked DLL (the game has it loaded) leaves nothing half written behind.
function dllKopieren(fs, path, dll, ziel) {
  if (!fs.existsSync(dll)) return 'fehlt';
  if (gleich(fs, dll, ziel)) return 'gleich';
  fs.mkdirSync(path.dirname(ziel), { recursive: true });
  const neu = `${ziel}.neu`;
  fs.copyFileSync(dll, neu);
  try { fs.renameSync(neu, ziel); } catch (e) {
    try { fs.unlinkSync(neu); } catch { /* already gone */ }
    if (['EBUSY', 'EPERM', 'EACCES'].includes(e.code)) return 'gesperrt';
    throw e;
  }
  return 'neu';
}

// Loads after the last unload of ours, if any, and before "writeplugins" like the lines of the hub.
function ladeZeile(fs, path, bakkes) {
  const datei = path.join(bakkes, 'cfg', 'plugins.cfg'), liste = zeilen(fs, datei) || [];
  while (liste.length && !liste.at(-1)) liste.pop();
  const treffer = liste.map((z, i) => [LADEN.exec(z), i]).filter(([m]) => m), letzte = treffer.at(-1);
  if (letzte && letzte[0][1].toLowerCase() === 'load') return false;
  const ende = liste.findIndex((z, i) => z.trim().toLowerCase() === 'writeplugins' && (!letzte || i > letzte[1]));
  if (ende >= 0) liste.splice(ende, 0, `plugin load ${NAME}`); else liste.push(`plugin load ${NAME}`);
  schreiben(fs, path, datei, liste);
  return true;
}

function befehleFreigeben(fs, path, bakkes) {
  const datei = path.join(bakkes, 'data', 'rcon_commands.cfg'), da = (zeilen(fs, datei) || []).map((z) => z.trim()).filter(Boolean);
  const fehlen = ALLE.filter((b) => !da.includes(b));
  if (fehlen.length) schreiben(fs, path, datei, [...da, ...fehlen]);
  return fehlen;
}

function einrichten({ fs, path, bakkes, dll, hub, ziel, log }) {
  if (!bakkes || !fs.existsSync(bakkes)) return { ok: false, grund: 'no BakkesMod' };
  if (hub && Array.isArray(hub.RCON_COMMANDS)) for (const b of ALLE) if (!hub.RCON_COMMANDS.includes(b)) hub.RCON_COMMANDS.push(b);
  const liste = befehleFreigeben(fs, path, bakkes);
  const kopie = dllKopieren(fs, path, dll, path.join(bakkes, 'plugins', `${NAME}.dll`));
  const cfg = kopie !== 'fehlt' && ladeZeile(fs, path, bakkes);
  if (ziel) {
    const inhalt = `${JSON.stringify({ ordner: bakkes })}\n`;
    if (zeilen(fs, ziel)?.join('\n') !== inhalt.trim()) fs.writeFileSync(ziel, inhalt);
  }
  if (kopie === 'gesperrt') log('Replays plugin: the game has the old one loaded, trying again later');
  return { ok: kopie !== 'fehlt', dll: kopie, cfg, liste };
}

// Checks now and every ten minutes. Logs only what changed, so the log does not fill up.
function aktivieren({ fs, path, bakkes, dll, hub, ziel, log, alle = 10 * 60 * 1000 }) {
  let zuletzt = '';
  const pruefen = () => {
    try {
      const r = einrichten({ fs, path, bakkes: bakkes(), dll, hub, ziel, log });
      const text = r.ok ? `plugin ${r.dll}${r.cfg ? ', loads with BakkesMod' : ''}${r.liste.length ? `, ${r.liste.length} commands allowed` : ''}` : r.grund || `plugin ${r.dll}`;
      if (text !== zuletzt && (r.dll !== 'gleich' || r.cfg || r.liste.length || !zuletzt)) log(`Replays plugin: ${text}`);
      zuletzt = text;
    } catch (e) { log(`Replays plugin: ${e.message}`); }
  };
  pruefen();
  setInterval(pruefen, alle).unref();
}

module.exports = { TRAINING, einrichten, aktivieren, BEFEHLE, HUB_FEHLT, NAME };
