'use strict';
// Replays of career games, in the hub's main process: arms the plugin before a game, collects its recording afterwards,
// evaluates it once for the pages, and opens a replay at a moment.
const crypto = require('crypto');
const W = require('./replays-werte.js');

const LAENGE = 5120, BREITE = 4096, DRITTEL = LAENGE / 3; // the field in Unreal units, goals at y = ±5120
const UEBERSCHALL = 79; // km/h, from 2200 units per second
const LUFT = 300; // units above the ground, about 3 m
const DRUCK_ABSCHNITTE = 30, WAERME = [16, 10];
const VORHER = 5; // seconds before the moment the replay starts
const DANACH = 3; // seconds a highlight goes on after its moment
const SZENE = { tor: 'Goal', luft: 'Aerial goal', rettung: 'Save', demo: 'Demo' };
// The plugin draws its text with the game's font: plain ASCII, so names lose their accents.
const ascii = (s) => String(s || '').replace(/ø/g, 'o').replace(/Ø/g, 'O').replace(/ß/g, 'ss').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '').trim();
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
  // weg: players of the team that conceded who were in the other half at that moment.
  const tore = d.tore.map((g) => {
    const i = n ? stelle(d.t, g.t) : -1, weg = [];
    if (i >= 0) d.spieler.forEach((s, j) => { const a = d.autos[i] && d.autos[i][j]; if (s.team !== g.team && a && richtung(s.team) * a[1] > 0) weg.push(j); });
    return { t: g.t, uhr: g.uhr, team: g.team, schuetze: g.schuetze, vorlage: g.vorlage, kmh: g.kmh, hoehe: g.hoehe, luft: g.hoehe > LUFT, weg };
  });
  // The ball in the 1.5 s before a scene, for the small pictures of the field. In the direction of my team.
  const bahn = (t) => {
    if (!n) return [];
    const i = stelle(d.t, t), r = richtung(meinTeam), raus = [];
    for (let k = Math.max(0, i - 15); k <= i; k += 3) raus.push([Math.round(r * d.ball[k][1]), Math.round(r * d.ball[k][0])]);
    return raus;
  };
  // The game clock (seconds left) at a moment. The replay is found by it: the recorded time also runs during goal replays.
  const uhrAm = (t) => (n && Array.isArray(d.uhr) && Number.isFinite(d.uhr[stelle(d.t, t)]) ? d.uhr[stelle(d.t, t)] : null);
  const szenen = [
    ...tore.map((g) => ({ art: 'tor', t: g.t, uhr: g.uhr, spieler: g.schuetze, luft: g.luft, kmh: g.kmh, wert: 3 + (g.luft ? 1 : 0) + g.kmh / 200 })),
    ...rettungen(d, richtung),
    ...d.demos.filter(([, a]) => a >= 0).map(([t, a, o]) => ({ art: 'demo', t, spieler: a, opfer: o, wert: 1 })),
  ].sort((a, b) => b.wert - a.wert).slice(0, 8).sort((a, b) => a.t - b.t).map((s) => ({ ...s, t: Math.round(s.t * 10) / 10, uhr: Number.isFinite(s.uhr) ? s.uhr : uhrAm(s.t), wert: Math.round(s.wert * 100) / 100, bahn: bahn(s.t) }));
  return { v: 1, ich: ich >= 0 ? ich : null, start: n ? d.t[0] : 0, stand: d.stand, verlaengerung: !!d.verlaengerung, fertig: d.fertig !== false, dauer: Math.round(dauer), karte: d.karte, spieler, tore, druck, waerme, szenen };
}

// spiel: { laeuft(), starten() } for Rocket League, starten gives a reason if it cannot. warte: setTimeout.
function erstelle({ fs, path, bakkes, ziel, root, rcon, log, spiel = null, takt = setInterval, warte = setTimeout, jetzt = Date.now, schluessel = () => crypto.randomBytes(4).toString('hex') }) {
  const quelle = () => { const b = bakkes(); return b && path.join(b, 'data', 'ultimatereplays'); };
  function eigene(state) {
    const rl = state && state.rlhu;
    if (!rl || typeof rl !== 'object') return null;
    // extras: recordings of this career go through homework, records and the duo (replays-ablauf.js) from the first one on.
    if (!rl.replays) rl.replays = { schluessel: schluessel(), spiele: {}, extras: 1 };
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
    // Busy for a moment (a virus scan): the next round tries again, the other recordings go on.
    if (wegZiehen) try { verschieben(datei, eigen); } catch (e) { log(`Replays: ${spiel} could not be moved yet: ${e.message}`); return; }
    const ich = (state.players || []).find((p) => p.id === state.userPlayerId);
    // Collected again: star, goal of the month and the noted series stay.
    const alt = { ...r.spiele[spiel] };
    delete alt.weg;
    r.spiele[spiel] = { ...alt, kurz, am: state.currentDate, saison: state.season, wertung: ich ? ich.rating : null };
  }

  // The pages need the series and the game, but Ultimate takes its own matches out of the hub's list after the next day.
  // So everything is copied into the entry while the fixture is still there.
  function festhalten(state) {
    const r = eigene(state);
    if (!r) return;
    const turniere = [...(state.events || []), ...((state.duels && state.duels.events) || [])];
    for (const [key, e] of Object.entries(r.spiele)) {
      const [id, n] = key.split('-').map(Number), fx = (state.fixtures || []).find((f) => f.id === id);
      if (!fx) continue;
      const daheim = fx.homeId === state.userTeamId || (fx.homeId !== state.userTeamId && fx.awayId !== state.userTeamId && (fx.lineups && fx.lineups[fx.homeId] || []).includes(state.userPlayerId));
      const [wir, sie] = daheim ? [fx.homeId, fx.awayId] : [fx.awayId, fx.homeId], g = (fx.games || [])[n - 1];
      const turnier = turniere.find((t) => t.id === (fx.duelId ?? fx.eventId));
      e.fx = { id, date: fx.date, stage: fx.stage || null, event: turnier ? turnier.name : null, bestOf: fx.bestOf, wir, gegner: sie, siege: daheim ? [fx.homeWins, fx.awayWins] : [fx.awayWins, fx.homeWins], rlhu: fx.rlhu ?? null };
      if (!g) continue;
      const zeilen = (seite, eigen) => (g[seite] || []).map((z) => ({ id: z.id, name: z.name, wir: eigen, goals: z.goals || 0, assists: z.assists || 0, saves: z.saves || 0, shots: z.shots || 0, points: z.points || 0 }));
      e.spiel = { tore: daheim ? [g.homeGoals, g.awayGoals] : [g.awayGoals, g.homeGoals], replay: typeof g.replay === 'string' && !e.weg ? g.replay : (e.spiel && e.spiel.replay) || null,
        zeilen: [...zeilen(daheim ? 'homeLines' : 'awayLines', true), ...zeilen(daheim ? 'awayLines' : 'homeLines', false)] };
    }
  }

  // Space on the disk: recordings and the hub's replays of this career.
  const groesse = (datei) => { try { return fs.statSync(datei).size; } catch { return 0; } };
  function platz(state) {
    const r = eigene(state);
    if (!r) return;
    let bytes = 0, anzahl = 0;
    for (const [key, e] of Object.entries(r.spiele)) {
      if (e.weg) continue;
      anzahl++;
      bytes += groesse(path.join(ziel, r.schluessel, `${key}.json`));
      if (e.spiel && e.spiel.replay) bytes += groesse(path.resolve(root, e.spiel.replay));
    }
    r.platz = { mb: Math.round(bytes / 1e5) / 10, anzahl };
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
    festhalten(state);
    platz(state);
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
    const r = eigene(state), e = r && r.spiele[`${fx}-${spiel}`], pfad = g && typeof g.replay === 'string' ? g.replay : e && !e.weg && e.spiel && e.spiel.replay;
    if (!pfad || typeof pfad !== 'string' || !/\.replay$/i.test(pfad)) return nein('There is no replay of this game.');
    const datei = path.resolve(root, pfad), innen = path.relative(root, datei);
    // A semicolon would end the command in the BakkesMod console.
    if (!innen || innen.startsWith('..') || path.isAbsolute(innen) || datei.includes(';') || datei.includes('"')) return nein('There is no replay of this game.');
    if (state.career && state.career.pendingMatch != null) return nein('Possible after your match');
    if (!fs.existsSync(datei)) return nein('The replay file is no longer there.');
    const b = bakkes();
    if (!b) return nein('BakkesMod was not found.');
    const sek = Number(t), { ab, uhr } = start(sek, uhrVon(e, sek));
    return oeffnen(state, ['rcon_refresh_allowed', `ultimatereplays_play "${datei.replace(/\\/g, '/')}" ${ab}${uhr != null ? ` ${uhr}` : ''}`], b);
  }

  // The game clock (seconds left) at a moment of a recording, from its goals and scenes. null if unknown, at the start or in overtime.
  function uhrVon(e, t) {
    const k = e && e.kurz;
    if (!k || !Number.isFinite(t) || t <= 0) return null;
    const ot = k.verlaengerung ? (k.tore || []).at(-1) : null, nah = (x) => Math.abs(x.t - t) < 0.3;
    if (ot && nah(ot)) return null;
    const x = [...(k.tore || []), ...(k.szenen || [])].find((y) => nah(y) && Number.isFinite(y.uhr));
    return x ? x.uhr : null;
  }
  // Where the plugin opens the replay: VORHER seconds before the moment on the game clock if it is known. The replay time is at least
  // the time played, so the plugin starts there and moves forward by the clock. Without a clock the recorded time has to do.
  function start(t, uhr) {
    if (uhr != null) { const ziel = Math.min(300, uhr + VORHER); return { ab: Math.max(0, 300 - ziel), uhr: ziel }; }
    return { ab: Number.isFinite(t) ? Math.min(7200, Math.max(0, Math.round((t - VORHER) * 10) / 10)) : 0, uhr: null };
  }

  // Rocket League has to run with BakkesMod. If it does not, it is started the way the hub starts it for its menu, and the
  // commands wait for BakkesMod to answer. startet tells the page which hint to show.
  const START_PAUSE = 20000, START_FRIST = 150000, NOCHMAL = 3000;
  function oeffnen(state, befehle, b) {
    const r = eigene(state);
    if (spiel && !spiel.laeuft()) {
      const grund = spiel.starten();
      if (grund) return nein(grund);
      r.startet = true;
      warte(() => senden(befehle, b, START_FRIST), START_PAUSE);
      return { ok: true };
    }
    r.startet = false;
    senden(befehle, b, 15000);
    return { ok: true };
  }
  // Again every few seconds while the game is not ready yet. A newer click replaces an older one that still waits.
  let auftrag = 0;
  function senden(befehle, b, frist) {
    const nr = ++auftrag, bis = jetzt() + frist;
    const versuch = () => rcon.send(befehle, { ...rcon.readConfig(path.join(b, 'cfg', 'config.cfg')), timeoutMs: 6000 }).catch((e) => {
      if (nr === auftrag && /ECONNREFUSED|ECONNRESET|timed? ?out/i.test(String(e.message)) && jetzt() < bis) { warte(versuch, NOCHMAL); return; }
      log(`Replays, watch in game: ${e.message}`);
    });
    versuch();
  }

  // Season highlights (W-0021): the ten best scenes of this season one after another in the game, played by the plugin from reel.json.
  function highlights(state) {
    const r = eigene(state);
    if (!r) return nein('This is not possible anymore.');
    if (state.career && state.career.pendingMatch != null) return nein('Possible after your match');
    const b = bakkes(), q = quelle();
    if (!b || !q) return nein('BakkesMod was not found.');
    const liste = [];
    for (const s of W.rueckblick(state.rlhu, state.season, null).szenen) {
      const e = r.spiele[s.key], pfad = e && !e.weg && e.spiel && e.spiel.replay;
      if (typeof pfad !== 'string' || !/\.replay$/i.test(pfad)) continue;
      const datei = path.resolve(root, pfad), innen = path.relative(root, datei);
      if (!innen || innen.startsWith('..') || path.isAbsolute(innen) || /[;"\r\n]/.test(datei) || !fs.existsSync(datei)) continue;
      const club = ((state.teams || []).find((x) => x.id === s.fx.gegner) || {}).name || '';
      const { ab, uhr } = start(s.t, uhrVon(e, s.t));
      liste.push({ datei: datei.replace(/\\/g, '/'), ab, bis: Math.round((ab + VORHER + DANACH) * 10) / 10, ...(uhr != null && { uhr }), text: `${SZENE[s.art === 'tor' && s.luft ? 'luft' : s.art] || 'Scene'} vs ${club}${s.kmh ? `  ${Math.round(s.kmh)} km/h` : ''}` });
    }
    if (!liste.length) return nein('There is no replay of these scenes anymore.');
    const reel = { v: 1, szenen: liste.map((x, i) => ({ datei: x.datei, ab: x.ab, bis: x.bis, ...(x.uhr != null && { uhr: x.uhr }), zeile1: `HIGHLIGHTS SEASON ${state.season}  ${i + 1}/${liste.length}`, zeile2: ascii(x.text) })) };
    fs.mkdirSync(q, { recursive: true });
    fs.writeFileSync(path.join(q, 'reel.json'), JSON.stringify(reel));
    const a = oeffnen(state, ['rcon_refresh_allowed', 'ultimatereplays_reel'], b);
    return a.ok ? { ok: true, n: liste.length } : a;
  }

  function stern(state, { fx }) {
    const r = eigene(state), alle = r ? Object.entries(r.spiele).filter(([key]) => key.startsWith(`${fx}-`)) : [];
    if (!alle.length) return nein('This is not possible anymore.');
    const an = !alle.some(([, e]) => e.stern);
    for (const [, e] of alle) e.stern = an;
    return { ok: true };
  }

  const { REGELN, regelnVon } = W;
  function regeln(state, neu) {
    const r = eigene(state);
    if (!r || ![0, 1, 2].includes(neu.nach ?? 2) || Object.entries(neu).some(([k, v]) => !Object.hasOwn(REGELN, k) || (k !== 'nach' && typeof v !== 'boolean'))) return nein('This is not possible anymore.');
    r.regeln = { ...regelnVon(r), ...neu };
    return { ok: true };
  }

  const wegDamit = (state, r) => W.wegDamit(r, state.season, (state.rlhu && state.rlhu.rivalenListe) || []);

  // Deletes the recording and the hub's replay of each entry. The evaluation stays, so statistics and the review keep working.
  function aufraeumen(state) {
    const r = eigene(state);
    if (!r) return nein('This is not possible anymore.');
    let n = 0;
    for (const [key, e] of wegDamit(state, r)) {
      const weg = (datei) => { try { fs.unlinkSync(datei); } catch (x) { if (x.code !== 'ENOENT') throw x; } };
      try {
        weg(path.join(ziel, r.schluessel, `${key}.json`));
        const pfad = e.spiel && e.spiel.replay, datei = pfad && path.resolve(root, pfad), innen = datei && path.relative(root, datei);
        if (innen && !innen.startsWith('..') && !path.isAbsolute(innen) && /\.replay$/i.test(datei)) weg(datei);
        e.weg = true;
        if (e.spiel) e.spiel.replay = null;
        n++;
      } catch (x) { log(`Replays, clean-up of ${key}: ${x.message}`); }
    }
    platz(state);
    if (n) log(`Replays: ${n} cleaned up`);
    return { ok: true, n };
  }

  // Goal of the month: on the first day of a new month, the best goal of the month before from all recorded games.
  // Speed and a goal from the air count most, then finals and semi-finals. Returns the winner once, otherwise null.
  function monat(state) {
    const r = eigene(state);
    if (!r) return null;
    const jetzt = state.currentDate.slice(0, 7), vorher = r.monat;
    if (vorher === jetzt) return null;
    r.monat = jetzt;
    if (!vorher) return null;
    const best = W.kandidat(r, vorher);
    if (!best) return null;
    const { key, e, g } = best, k = e.kurz, s = k.spieler[g.schuetze], meins = s.team === (k.ich != null ? k.spieler[k.ich].team : 0);
    const szene = (k.szenen || []).find((x) => x.art === 'tor' && Math.abs(x.t - g.t) < 0.2);
    const sieger = { monat: vorher, key, t: g.t, name: s.name, ich: g.schuetze === k.ich, kmh: g.kmh || 0, hoehe: g.hoehe || 0, luft: !!g.luft, bahn: szene ? szene.bahn : [],
      club: meins ? e.fx.wir : e.fx.gegner, gegen: meins ? e.fx.gegner : e.fx.wir, event: e.fx.event, stage: e.fx.stage, anzahl: W.monatsTore(r, vorher).length, datum: state.currentDate };
    r.tdm = [...(r.tdm || []), sieger].slice(-24);
    r.spiele[sieger.key].tdm = true;
    return sieger;
  }

  // Once at the start of every season.
  function saisonwechsel(state) {
    const r = eigene(state);
    if (!r || r.saison === state.season) return false;
    const neu = r.saison != null;
    r.saison = state.season;
    if (neu) aufraeumen(state);
    return neu;
  }

  return { befehle, einsammeln, abspielen, highlights, beobachten, festhalten, stern, regeln, aufraeumen, saisonwechsel, monat, wegDamit: (state) => wegDamit(state, eigene(state)) };
}

module.exports = { erstelle, auswerten };
