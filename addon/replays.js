'use strict';
// Replays of career games, in the hub's main process: arms the plugin before a game, collects its recording afterwards,
// evaluates it once for the pages, and opens a replay at a moment.
const crypto = require('crypto');

const LAENGE = 5120, BREITE = 4096, DRITTEL = LAENGE / 3; // the field in Unreal units, goals at y = ±5120
const UEBERSCHALL = 79; // km/h, from 2200 units per second
const LUFT = 300; // units above the ground, about 3 m
const DRUCK_ABSCHNITTE = 30, WAERME = [16, 10];
const VORHER = 5; // seconds before the moment the replay starts
const SCHAUEN = 10 * 1000, WARTEN = 30 * 60 * 1000;

const prozent = (teil, ganz) => (ganz ? Math.round((100 * teil) / ganz) : 0);

// Index of the sample at or just before time t.
function stelle(zeiten, t) {
  let lo = 0, hi = zeiten.length - 1;
  while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if (zeiten[m] <= t) lo = m; else hi = m - 1; }
  return lo;
}

// Saves: I touch the ball close to our goal while it flies at it, and shortly after it flies away.
function rettungen(d, richtung) {
  const raus = [];
  for (const [t, j] of d.beruehrungen) {
    const s = d.spieler[j], i = stelle(d.t, t), y = (k) => richtung(s.team) * d.ball[k][1];
    if (!s || i < 1 || i + 1 >= d.ball.length || y(i) > -LAENGE + 1600) continue;
    if (y(i) - y(i - 1) > -100) continue;
    let weg = false;
    for (let k = i + 1; k <= Math.min(i + 8, d.ball.length - 1); k++) if (y(k) - y(k - 1) >= 100) { weg = true; break; }
    if (weg) raus.push({ art: 'rettung', t, spieler: j, wert: 2 });
  }
  return raus;
}

// Everything the pages need from one recorded game, small enough to live in the career.
function auswerten(d) {
  const ich = d.spieler.findIndex((s) => s.ich), meinTeam = ich >= 0 ? d.spieler[ich].team || 0 : 0;
  const richtung = (team) => (team === 0 ? 1 : -1); // + points at the goal of the other team
  const n = d.t.length, dauer = n ? d.t[n - 1] - d.t[0] : 0, minuten = Math.max(dauer / 60, 1 / 60);
  const spieler = d.spieler.map((s, j) => {
    let proben = 0, kmh = 0, ueber = 0, luft = 0, verbraucht = 0, vorher = null;
    const zonen = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const a = d.autos[i] && d.autos[i][j];
      if (!a) { vorher = null; continue; }
      const [, y, z, tempo, boost] = a;
      proben++; kmh += tempo;
      if (tempo >= UEBERSCHALL) ueber++;
      if (z > LUFT) luft++;
      if (vorher != null && boost < vorher) verbraucht += vorher - boost;
      vorher = boost;
      const vor = richtung(s.team) * y;
      zonen[vor < -DRITTEL ? 0 : vor > DRITTEL ? 2 : 1]++;
    }
    return {
      name: s.name, team: s.team, bot: !!s.bot, ich: j === ich,
      tore: d.tore.filter((g) => g.schuetze === j).length,
      vorlagen: d.tore.filter((g) => g.vorlage === j).length,
      beruehrungen: d.beruehrungen.filter(([, k]) => k === j).length,
      demos: d.demos.filter(([, a]) => a === j).length,
      kmh: proben ? Math.round(kmh / proben) : 0,
      ueberschall: prozent(ueber, proben), luft: prozent(luft, proben),
      boostMin: Math.round(verbraucht / minuten),
      zonen: zonen.map((z) => prozent(z, proben)),
    };
  });
  // Pressure: per part of the game, how much of the time the ball was in the half of the other team, from -100 to 100.
  const druck = Array.from({ length: DRUCK_ABSCHNITTE }, (_, b) => {
    const von = Math.floor((b * n) / DRUCK_ABSCHNITTE), bis = Math.max(von + 1, Math.floor(((b + 1) * n) / DRUCK_ABSCHNITTE));
    let vorn = 0, alle = 0;
    for (let i = von; i < Math.min(bis, n); i++) { alle++; if (richtung(meinTeam) * d.ball[i][1] > 0) vorn++; }
    return alle ? Math.round(200 * (vorn / alle) - 100) : 0;
  });
  // Where I was: columns from our goal to theirs, rows across the field, 0 to 9.
  const [spalten, zeilen] = WAERME, raster = Array.from({ length: zeilen }, () => new Array(spalten).fill(0));
  for (let i = 0; i < n; i++) {
    const a = d.autos[i] && d.autos[i][ich];
    if (!a) continue;
    const r = richtung(meinTeam), x = r * a[1], q = r * a[0];
    const sp = Math.min(spalten - 1, Math.max(0, Math.floor(((x + LAENGE) / (2 * LAENGE)) * spalten)));
    const ze = Math.min(zeilen - 1, Math.max(0, Math.floor(((q + BREITE) / (2 * BREITE)) * zeilen)));
    raster[ze][sp]++;
  }
  const hoechstes = Math.max(1, ...raster.flat());
  const waerme = ich >= 0 ? raster.map((z) => z.map((c) => Math.round((9 * c) / hoechstes))) : null;
  const tore = d.tore.map((g) => ({ t: g.t, uhr: g.uhr, team: g.team, schuetze: g.schuetze, vorlage: g.vorlage, kmh: g.kmh, luft: g.hoehe > LUFT }));
  const szenen = [
    ...tore.map((g) => ({ art: 'tor', t: g.t, spieler: g.schuetze, luft: g.luft, kmh: g.kmh, wert: 3 + (g.luft ? 1 : 0) + g.kmh / 200 })),
    ...rettungen(d, richtung),
    ...d.demos.filter(([, a]) => a >= 0).map(([t, a, o]) => ({ art: 'demo', t, spieler: a, opfer: o, wert: 1 })),
  ].sort((a, b) => b.wert - a.wert).slice(0, 8).sort((a, b) => a.t - b.t).map(({ wert, ...s }) => ({ ...s, t: Math.round(s.t * 10) / 10 }));
  return { v: 1, ich: ich >= 0 ? ich : null, stand: d.stand, verlaengerung: !!d.verlaengerung, fertig: d.fertig !== false, dauer: Math.round(dauer), karte: d.karte, spieler, tore, druck, waerme, szenen };
}

function erstelle({ fs, path, bakkes, ziel, root, rcon, log, takt = setInterval, jetzt = Date.now, schluessel = () => crypto.randomBytes(4).toString('hex') }) {
  const quelle = () => { const b = bakkes(); return b && path.join(b, 'data', 'ultimatereplays'); };
  function eigene(state) {
    const rl = state && state.rlhu;
    if (!rl || typeof rl !== 'object') return null;
    if (!rl.replays) rl.replays = { schluessel: schluessel(), spiele: {} };
    return rl.replays;
  }

  function verschieben(von, nach) {
    fs.mkdirSync(path.dirname(nach), { recursive: true });
    try { fs.renameSync(von, nach); } catch { fs.copyFileSync(von, nach); fs.unlinkSync(von); }
  }

  function aufnehmen(state, r, datei, spiel, wegZiehen) {
    const eigen = path.join(ziel, r.schluessel, `${spiel}.json`);
    let kurz;
    try { kurz = auswerten(JSON.parse(fs.readFileSync(datei, 'utf8'))); } catch (e) {
      log(`Replays: ${spiel} could not be read: ${e.message}`);
      try { verschieben(datei, path.join(ziel, r.schluessel, 'kaputt', `${spiel}.json`)); } catch { /* stays for the next try */ }
      return;
    }
    if (wegZiehen) verschieben(datei, eigen);
    r.spiele[spiel] = { kurz, am: state.currentDate };
  }

  // Collects the recordings of this career: new ones from BakkesMod, and ones that were moved but not yet saved with the career.
  function einsammeln(state) {
    const r = eigene(state);
    if (!r) return;
    const liste = (ordner) => { try { return fs.readdirSync(ordner); } catch { return []; } };
    const q = quelle(), muster = new RegExp(`^${r.schluessel}-(\\d+-\\d+)\\.json$`);
    if (q) for (const name of liste(q)) { const m = muster.exec(name); if (m) aufnehmen(state, r, path.join(q, name), m[1], true); }
    for (const name of liste(path.join(ziel, r.schluessel))) {
      const m = /^(\d+-\d+)\.json$/.exec(name);
      if (m && !r.spiele[m[1]]) aufnehmen(state, r, path.join(ziel, r.schluessel, name), m[1], false);
    }
  }

  // The career of the last arming. Loading another one replaces the object, so its files stay apart by their key.
  let uhr = null, bis = 0, zustand = null;
  function beobachten(state) {
    zustand = state;
    bis = jetzt() + WARTEN;
    if (uhr) return;
    uhr = takt(() => {
      try { einsammeln(zustand); } catch (e) { log(`Replays: ${e.message}`); }
      if (jetzt() > bis) { clearInterval(uhr); uhr = null; }
    }, SCHAUEN);
    if (uhr && uhr.unref) uhr.unref();
  }

  // Ultimate sees every batch the hub sends to BakkesMod. Our plugin is armed right after the hub's.
  function befehle(state, liste) {
    if (!Array.isArray(liste)) return liste;
    const r = liste.some((b) => /^rlcareer_(arm|disarm)\b/.test(b)) && eigene(state);
    if (!r) return liste;
    const raus = [];
    for (const b of liste) {
      raus.push(b);
      const arm = /^rlcareer_arm (\d+)/.exec(b), fx = arm && (state.fixtures || []).find((f) => f.id === Number(arm[1]));
      if (fx) { raus.push(`ultimatereplays_arm ${r.schluessel}-${fx.id}-${(fx.games || []).length + 1}`); beobachten(state); }
      if (/^rlcareer_disarm\b/.test(b)) raus.push('ultimatereplays_arm -');
    }
    return raus;
  }

  const nein = (error) => ({ ok: false, error });
  function abspielen(state, { fx, spiel, t }) {
    const f = (state.fixtures || []).find((x) => x.id === fx), g = f && Number.isInteger(spiel) && (f.games || [])[spiel - 1];
    if (!g || typeof g.replay !== 'string' || !/\.replay$/i.test(g.replay)) return nein('There is no replay of this game.');
    const datei = path.resolve(root, g.replay), innen = path.relative(root, datei);
    // A semicolon would end the command in the BakkesMod console.
    if (!innen || innen.startsWith('..') || path.isAbsolute(innen) || datei.includes(';') || datei.includes('"')) return nein('There is no replay of this game.');
    if (state.career && state.career.pendingMatch != null) return nein('Possible after your match');
    if (!fs.existsSync(datei)) return nein('The replay file is no longer there.');
    const b = bakkes();
    if (!b) return nein('BakkesMod was not found.');
    const ab = Math.max(0, Math.round((Number(t) - VORHER) * 10) / 10) || 0;
    rcon.send(['rcon_refresh_allowed', `ultimatereplays_play "${datei.replace(/\\/g, '/')}" ${ab}`], { ...rcon.readConfig(path.join(b, 'cfg', 'config.cfg')), timeoutMs: 6000 })
      .catch((e) => log(`Replays, watch in game: ${e.message}`));
    return { ok: true };
  }

  return { befehle, einsammeln, abspielen, beobachten };
}

module.exports = { erstelle, auswerten };
