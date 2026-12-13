'use strict';
// All rules for scrims and showmatches. No side effects, no language.
// Runs in the main process (ultimate.js) and in the hub window (display).
// "rl" is the add-on's own part of the save, state.rlhu.

const GASTGEBER = 'Feer';
const LAENGE = { 3: 0.6, 5: 1, 7: 1.4 };
const FOKUS = ['team', 'lesen', 'kick', 'ich'];
const STUFEN = [40, 65, 85];
const HYPE = { ank: 20, stream: 15, wort: 15, clip: 15 };
const HYPE_START = 15;
const ABENDE = { scrim: 1, show: 2 };
const ABENDE_WOCHE = 3;
const WOCHEN = 5;
const RANGLISTE = 20;
const OFFEN = ['waiting', 'accepted'];
// Reasons for declining. The first three also come with another day.
const TERMIN = ['termin', 'reise', 'training'];
const GRUENDE = [...TERMIN, 'pause', 'turnier', 'zuletzt', 'reichweite'];
const ABST_START = 30;
// Extra points for the rival: every showmatch, and answering them during the hype.
const RIVALE_SHOW = 2.5;
const RIVALE_WORT = 1.25;
const RIVALEN = 3;
const RIVALEN_CLUB = 2; // per club, they always play you together
const RIVALE_AB = 5; // points, except for the first one
// What a showmatch brings: followers per viewer, dollars per viewer, win bonus as a multiple of the fee.
const ERTRAG = { sieg: 0.25, niederlage: 0.05, gage: 0.05, praemie: 1 };
const PAUSE = 30; // days without another showmatch against the same person
const ANGEBOT = 8;
// Points per post, by its tone in the hub. What others write about me counts a bit less than what I write.
const TON = { callout: 2, cocky: 1, respect: -1 };
const TON_ANDERE = 0.75;
const ZOFF_MAX = 10;
const ZOFF_WOCHE = 0.9;
const STAND = 2; // version of state.rlhu
// English texts, translated where they are shown.
const TEXT = {
  grund: {
    termin: 'They already have an appointment that day.', reise: 'They are travelling that day.', training: 'They have their own training that day.', pause: 'They are taking a break that week.',
    turnier: 'They are preparing for the next tournament.', zuletzt: 'You have only just played each other.', reichweite: 'They want an opponent with more followers.',
  },
  weg: {
    club: 'You have changed clubs.', opponent: 'The opponent can no longer play.', lineup: 'You do not have three available players.', away: 'You are away that day.', partner: 'Your partner can no longer play.',
    locked: 'There is an RLCS tournament on that day.', season: 'The season is over.', missed: 'The day has passed.',
  },
};

const begrenzt = (n, von, bis) => Math.max(von, Math.min(bis, n));
const summe = (liste) => liste.reduce((a, b) => a + b, 0);

// ---- Days ----
const zeit = (tag) => Date.parse(`${tag}T12:00Z`);
const plusTage = (tag, n) => new Date(zeit(tag) + n * 864e5).toISOString().slice(0, 10);
const tageBis = (a, b) => Math.round((zeit(b) - zeit(a)) / 864e5);
const montag = (tag) => plusTage(tag, -((new Date(zeit(tag)).getUTCDay() + 6) % 7));

// Always the same number for the same text, so loading the save again changes nothing.
function zufall(text) {
  let h = 0x811c9dc5;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const wurf = (state, ...teile) => zufall([state.startDate, ...teile].join('|'));

// ---- Players and clubs ----
const spieler = (state, id) => (state.players || []).find((p) => p.id === id) || null;
const club = (state, id) => (state.teams || []).find((c) => c.id === id) || null;
const meinClub = (state) => club(state, state.userTeamId);
const aktiv = (p) => !!p && !p.retired && p.teamId >= 0;
const verfuegbar = (p, tag) => aktiv(p) && !(p.absence && p.absence.until && p.absence.until >= tag);
const wert = (p) => p.rating + (p.form || 0);
const nachWert = (a, b) => wert(b) - wert(a) || a.id - b.id;
const kader = (state, clubId) => ((club(state, clubId) || {}).playerIds || []).map((id) => spieler(state, id)).filter((p) => aktiv(p) && p.teamId === clubId).sort(nachWert);
function staerke(state, clubId) {
  const drei = kader(state, clubId).slice(0, 3);
  return drei.length ? summe(drei.map(wert)) / drei.length : 0;
}
const partner = (state, tag) => kader(state, state.userTeamId).filter((p) => p.id !== state.userPlayerId && verfuegbar(p, tag)).slice(0, 2).map((p) => p.id);
function aufstellung(state, tag) {
  const andere = partner(state, tag);
  return meinClub(state) && verfuegbar(spieler(state, state.userPlayerId), tag) && andere.length === 2 ? [state.userPlayerId, ...andere] : null;
}

// ---- Calendar ----
function turniere(state) {
  const region = (meinClub(state) || {}).region;
  const duelle = ((state.duels && state.duels.events) || []).filter((e) => !e.skipped && (e.kind === 'finals' || e.regionId === region));
  return [
    ...(state.events || []).map((e) => ({ art: e.kind, e })), ...duelle.map((e) => ({ art: 'duel', e })), ...((state.intl && state.intl.cups) || []).map((e) => ({ art: 'cup', e })),
  ].filter(({ e }) => e.startDate).map(({ art, e }) => ({ art, name: e.name, von: e.startDate, bis: e.endDate || e.startDate })).sort((a, b) => a.von.localeCompare(b.von));
}
const sperre = (state, tag) => turniere(state).find((t) => tag >= t.von && tag <= t.bis) || null;
function freiAb(state, tag) {
  let s;
  while ((s = sperre(state, tag))) tag = plusTage(s.bis, 1);
  return tag;
}
const saisonEnde = (state) => (state.events || []).map((e) => e.endDate || e.startDate).filter(Boolean).sort().pop() || state.currentDate;
const letzterTag = (state) => [plusTage(montag(state.currentDate), WOCHEN * 7 - 1), saisonEnde(state)].sort()[0];

const belegt = (e) => OFFEN.includes(e.st) || e.st === 'played';
const abende = (rl, tag, ohneId) => summe(rl.plan.filter((e) => e.id !== ohneId && belegt(e) && montag(e.tag) === montag(tag)).map((e) => ABENDE[e.art]));
const abwesend = (state, tag) => !verfuegbar(spieler(state, state.userPlayerId), tag);

// Can something be planned on this day? null means yes, otherwise the reason.
function planbar(state, rl, tag, kosten, ohneId, vorlauf = 2) {
  if (tag < plusTage(state.currentDate, vorlauf)) return 'soon';
  if (tag > letzterTag(state)) return 'late';
  if (sperre(state, tag)) return 'locked';
  if (rl.plan.some((e) => e.id !== ohneId && e.tag === tag && belegt(e))) return 'taken';
  if (abwesend(state, tag)) return 'away';
  return abende(rl, tag, ohneId) + kosten > ABENDE_WOCHE ? 'evenings' : null;
}

// ---- Scrims ----
// The group of the next tournament my club plays in. The hub draws it on the last day of the tournament before.
function gruppe(state) {
  const ich = state.userTeamId;
  for (const event of [...(state.events || [])].sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))) {
    if (event.stage === 'done') continue;
    const g = (event.groups || []).find((x) => (x.seeds || []).includes(ich));
    if (g) return { event, clubs: g.seeds.filter((id) => id !== ich) };
  }
  return null;
}
function scrimClubs(state) {
  const region = (meinClub(state) || {}).region, inGruppe = new Set((gruppe(state) || { clubs: [] }).clubs);
  return (state.teams || []).filter((c) => !c.national && c.region === region && c.id !== state.userTeamId && kader(state, c.id).length >= 3)
    .sort((a, b) => inGruppe.has(b.id) - inGruppe.has(a.id) || staerke(state, b.id) - staerke(state, a.id) || a.id - b.id).map((c) => c.id);
}
const laune = (state, clubId, tag) => Math.floor(wurf(state, 'laune', clubId, montag(tag)) * 31) - 20;
const gespielt = (rl, art, tag, tage, passt) => rl.plan.filter((e) => e.art === art && e.st === 'played' && e.tag <= tag && tageBis(e.tag, tag) <= tage && passt(e)).length;

function scrimChance(state, rl, clubId, tag) {
  const g = gruppe(state);
  const chance = 90 - 3 * Math.max(0, staerke(state, clubId) - staerke(state, state.userTeamId))
    - 10 * gespielt(rl, 'scrim', tag, 14, (e) => e.gegner === clubId)
    - (g && g.clubs.includes(clubId) ? 15 : 0) - ((rl.strafe[clubId] || '') >= tag ? 10 : 0) + laune(state, clubId, tag);
  return begrenzt(Math.round(chance), 15, 95);
}

function scrimErtrag(bo, fokus, selbst) {
  const f = LAENGE[bo] * (selbst ? 1 : 0.5), x = (n) => Math.round(n * f);
  return { abst: x(fokus === 'team' ? 12 : 6), wir: x(fokus === 'lesen' ? 40 : 20), sie: x(20), xp: x(fokus === 'ich' ? 300 : 100), kickoff: fokus === 'kick' };
}

const bonusStufe = (abst) => STUFEN.filter((s) => abst >= s).length;

// Extra strength for one player in one match. Only counts in 3v3 RLCS matches of my club.
function bonus(state, rl, fx, playerId) {
  const ich = state.userTeamId;
  if (!fx || fx.eventId == null || fx.duelId != null || fx.wcId != null || fx.kickoff || (fx.homeId !== ich && fx.awayId !== ich)) return 0;
  const gegner = fx.homeId === ich ? fx.awayId : fx.homeId, w = rl.wissen[gegner] || { wir: 0, sie: 0 };
  const in_ = (id) => ((club(state, id) || {}).playerIds || []).includes(playerId);
  if (in_(ich)) return Math.min(3, bonusStufe(rl.abst) + (w.wir >= 80 ? 1 : 0));
  return in_(gegner) && w.sie >= 80 ? 1 : 0;
}

// ---- Rival ----
// Every series against another player across the whole career: points for the rivalry (p), wins (s), defeats (n), my goals (a), theirs (b), the latest matches (l).
function begegnungen(state, archiv) {
  const ich = state.userPlayerId, alle = {};
  const saisons = [...(archiv || []).filter((h) => h && h.season < state.season), state];
  for (const s of saisons) {
    for (const f of s.fixtures || []) {
      if (!f.played || f.kickoff || f.wcId != null) continue;
      const dabei = (seite) => (f.games || []).some((g) => (g[seite] || []).some((z) => z && z.id === ich));
      const daheim = dabei('homeLines');
      if (!daheim && !dabei('awayLines')) continue;
      const wir = daheim ? f.homeWins : f.awayWins, sie = daheim ? f.awayWins : f.homeWins;
      let p = { final: 3, semi: 2 }[f.stage] || 1;
      if (f.duelId != null) p *= 2;
      if (sie > wir) p += 2;
      if (f.bestOf > 1 && wir + sie === f.bestOf) p += 1;
      if (s.season < state.season) p *= 0.7;
      const seine = daheim ? 'awayLines' : 'homeLines', meine = daheim ? 'homeLines' : 'awayLines', zeilen = (seite) => f.games.flatMap((g) => g[seite] || []).filter(Boolean);
      const tore = (seite, id) => summe(zeilen(seite).filter((z) => z.id === id).map((z) => z.goals || 0));
      const turnier = [...(s.events || []), ...((s.duels && s.duels.events) || [])].find((e) => e.id === (f.duelId ?? f.eventId));
      for (const id of new Set(zeilen(seine).map((z) => z.id))) {
        const b = (alle[id] ||= { p: 0, s: 0, n: 0, a: 0, b: 0, l: [] });
        b.p += p;
        b[wir > sie ? 's' : 'n']++;
        b.a += tore(meine, ich);
        b.b += tore(seine, id);
        b.l.push([f.date, turnier ? turnier.name : '', wir, sie]);
      }
    }
  }
  for (const b of Object.values(alle)) b.l = b.l.sort((x, y) => String(y[0]).localeCompare(String(x[0]))).slice(0, 6);
  return alle;
}
const rivalenPunkte = (alle) => Object.fromEntries(Object.entries(alle).map(([id, b]) => [id, b.p]));
// Only the most important ones go into the save.
const bilanzen = (alle) => Object.fromEntries(Object.entries(alle).sort((x, y) => y[1].p - x[1].p).slice(0, 150).map(([id, { p, ...b }]) => [id, b]));
const punkteGegen = (rl, id) => (rl.rivalen[id] || 0) + (rl.extra[id] || 0) + (rl.zoff[id] || 0);
const rivalitaet = (rl, ids) => Math.min(100, Math.round(Math.max(0, ...ids.map((id) => punkteGegen(rl, id))) * 4));
const gegnerMoeglich = (state, id) => { const p = spieler(state, id); return aktiv(p) && !!club(state, p.teamId) && p.teamId !== state.userTeamId && p.id !== state.userPlayerId; };

const besteDerRegion = (state) => {
  const region = (meinClub(state) || {}).region;
  return (state.players || []).filter((p) => gegnerMoeglich(state, p.id) && club(state, p.teamId).region === region).sort(nachWert).map((p) => p.id);
};
function rivalenListe(state, rl) {
  const stark = (id) => punkteGegen(rl, id) * ((rl.rivalenListe || []).includes(id) ? 1.15 : 1), proClub = {};
  const ids = [...new Set([rl.rivalen, rl.extra, rl.zoff].flatMap(Object.keys))].map(Number).filter((id) => punkteGegen(rl, id) > 0 && gegnerMoeglich(state, id))
    .sort((a, b) => stark(b) - stark(a) || a - b)
    .filter((id, i) => i === 0 || punkteGegen(rl, id) >= RIVALE_AB)
    .filter((id) => { const c = spieler(state, id).teamId; return (proClub[c] = (proClub[c] || 0) + 1) <= RIVALEN_CLUB; }).slice(0, RIVALEN);
  return ids.length ? ids.sort((a, b) => punkteGegen(rl, b) - punkteGegen(rl, a) || a - b) : besteDerRegion(state).slice(0, 1);
}
const istRivale = (rl, ids) => ids.some((id) => rl.rivalenListe.includes(id));

// ---- Posts ----
// The hub gives its own posts a tone. For what the player types there is none (or always "humble" for replies), so a few words decide.
// ponytail: a word list, it does not understand irony. Good enough as long as a post is only worth a few points.
const wort = (liste) => new RegExp(`(?<!\\p{L})(${liste})(?!\\p{L})`, 'iu');
const SCHARF = wort('washed|trash|garbage|clown|fraud|overrated|fluke|scared|coward|loser|pathetic|sit down|check the scoreboard|müll|schlecht|überschätzt|peinlich|lächerlich|feige|angst|versager|glückstreffer|loser|basura|payaso|sobrevalorado|miedo|cobarde|perdedor|lixo|palhaço|superestimado|medo|covarde|fraco|nul|nulle|surcoté|ridicule|peur|lâche|ضعيف|سيئ|فاشل|خائف|مهرج');
const NETT = wort('respect|well played|gg|ggs|wp|congrats|congratulations|legend|goat|love|respekt|glückwunsch|stark|gut gespielt|danke|felicidades|respeto|bien jugado|gracias|parabéns|respeito|bem jogado|obrigado|bravo|félicitations|bien joué|merci|احترام|مبروك|شكرا|رائع');
// All posts after "ab" between me and another player. heissen: handle to player id.
function postPunkte(state, ab, heissen) {
  const ich = state.userPlayerId, s = state.social || {}, punkte = {};
  const posts = new Map([...(s.archive || []), ...(s.mine || []), ...(s.posts || [])].filter((p) => p && p.id != null).map((p) => [p.id, p]));
  let bis = ab;
  for (const p of posts.values()) {
    if (p.id <= ab) continue;
    bis = Math.max(bis, p.id);
    if (p.kind !== 'player') continue;
    const meiner = !!p.mine || p.authorId === ich, text = String(p.text || ''), zuvor = posts.get(p.replyTo);
    const er = !meiner ? p.targetId === ich && p.authorId : zuvor ? zuvor.kind === 'player' && zuvor.authorId : (text.match(/@[\p{L}\p{N}_.-]+/gu) || []).map((h) => heissen(h.slice(1).toLowerCase())).find((id) => id != null);
    if (!Number.isInteger(er) || er === ich) continue;
    const getippt = meiner && (!p.tone || p.tone === 'humble') && (SCHARF.test(text) ? 'callout' : NETT.test(text) ? 'respect' : null);
    const n = TON[getippt || (p.cpCategory === 'rivalry' ? 'callout' : p.tone)];
    if (n) punkte[er] = (punkte[er] || 0) + n * (meiner ? 1 : TON_ANDERE) * ZOFF_WOCHE ** Math.max(0, Math.floor(tageBis(p.date, state.currentDate) / 7));
  }
  return { punkte, bis };
}

// ---- Feer ranking. A row is a player (1v1) or a club (2v2), my own row is 'ich'. ----
const duo = (state, clubId) => kader(state, clubId).slice(0, 2).map((p) => p.id);
function zeilenWert(state, k, modus) {
  if (k === 'ich') {
    const ich = wert(spieler(state, state.userPlayerId) || { rating: 0 });
    if (modus === 1) return ich;
    const p = spieler(state, partner(state, state.currentDate)[0]);
    return p ? (ich + wert(p)) / 2 : ich;
  }
  if (modus === 1) return wert(spieler(state, k) || { rating: 0 });
  const zwei = duo(state, k).map((id) => wert(spieler(state, id)));
  return zwei.length === 2 ? summe(zwei) / 2 : 0;
}
const rangKandidaten = (state, modus) => (modus === 1
  ? (state.players || []).filter((p) => gegnerMoeglich(state, p.id) || (aktiv(p) && p.teamId === state.userTeamId && p.id !== state.userPlayerId)).map((p) => p.id)
  : (state.teams || []).filter((c) => !c.national && c.id !== state.userTeamId && duo(state, c.id).length === 2).map((c) => c.id));
const sortiert = (state, ks, modus) => ks.map((k) => ({ k, w: zeilenWert(state, k, modus) })).sort((a, b) => b.w - a.w || (a.k === 'ich' ? 1 : b.k === 'ich' ? -1 : a.k - b.k)).map((x) => x.k);
const neueZeile = (k) => ({ k, s: 0, n: 0 });

function rangStart(state, modus) {
  const alle = sortiert(state, [...rangKandidaten(state, modus), 'ich'], modus);
  const oben = alle.slice(0, RANGLISTE);
  if (!oben.includes('ich')) oben[RANGLISTE - 1] = 'ich';
  return oben.map(neueZeile);
}
// Whoever retires or loses their club drops out, the best ones not listed join at the end.
function rangPflegen(state, liste, modus) {
  const moeglich = new Set([...rangKandidaten(state, modus), 'ich']);
  const bleibt = liste.filter((z) => moeglich.has(z.k));
  if (!bleibt.some((z) => z.k === 'ich')) bleibt.push(neueZeile('ich'));
  const drin = new Set(bleibt.map((z) => z.k));
  const neu = sortiert(state, [...moeglich].filter((k) => !drin.has(k)), modus).slice(0, Math.max(0, RANGLISTE - bleibt.length));
  return [...bleibt, ...neu.map(neueZeile)];
}
function rangWoche(state, rang, tag) {
  const einer = (modus) => {
    const liste = rangPflegen(state, rang[modus], modus).map((z) => ({ ...z }));
    const paare = liste.map((z, i) => i).filter((i) => i + 1 < liste.length && liste[i].k !== 'ich' && liste[i + 1].k !== 'ich');
    if (!paare.length) return liste;
    const i = paare[Math.floor(wurf(state, 'rang', modus, tag) * paare.length)];
    const vorsprung = zeilenWert(state, liste[i].k, modus) - zeilenWert(state, liste[i + 1].k, modus);
    const obenGewinnt = wurf(state, 'sieg', modus, tag) < 1 / (1 + 10 ** (-vorsprung / 8));
    liste[obenGewinnt ? i : i + 1].s++;
    liste[obenGewinnt ? i + 1 : i].n++;
    if (!obenGewinnt) [liste[i], liste[i + 1]] = [liste[i + 1], liste[i]];
    return liste;
  };
  return { 1: einer(1), 2: einer(2) };
}
function rangNachShow(liste, gegnerK, gewonnen) {
  const neu = liste.map((z) => ({ ...z }));
  const von = neu.findIndex((z) => z.k === 'ich'), er = neu.findIndex((z) => z.k === gegnerK);
  neu[von][gewonnen ? 's' : 'n']++;
  if (er >= 0) neu[er][gewonnen ? 'n' : 's']++;
  const nach = gewonnen ? (er >= 0 && er < von ? Math.max(er, von - 3) : von) : er < 0 || er > von ? Math.min(neu.length - 1, von + 1) : von;
  neu.splice(nach, 0, ...neu.splice(von, 1));
  return neu;
}
const rangPlatz = (liste, k = 'ich') => liste.findIndex((z) => z.k === k) + 1;

// ---- Showmatches ----
// The day from which somebody is available again, null if they are.
const pauseBis = (rl, ids, heute) => rl.shows.filter((x) => x.ids.some((id) => ids.includes(id))).map((x) => plusTage(x.tag, PAUSE)).filter((tag) => tag > heute).sort().pop() || null;
// Can I ask these players for a showmatch today? Not during their break and not while there is another date with one of them.
const showFrei = (state, rl, ids) => !pauseBis(rl, ids, state.currentDate) && !rl.plan.some((e) => e.art === 'show' && OFFEN.includes(e.st) && e.gegner.some((id) => ids.includes(id)));
// Rivals first, then a few of about my level, at least two from my region, and others until the list is full.
function angebote(state, rl, modus) {
  const aus = [];
  const dazu = (liste, bis) => {
    for (const ids of liste) {
      if (aus.length >= bis) return;
      if (ids.length === modus && ids.every((id) => gegnerMoeglich(state, id)) && showFrei(state, rl, ids) && !aus.some((a) => a.ids.join() === ids.join())) aus.push({ ids, club: spieler(state, ids[0]).teamId });
    }
  };
  const rivalen = rl.rivalenListe.filter((id) => gegnerMoeglich(state, id));
  let meine, region;
  if (modus === 1) {
    const liste = rl.rang[1].map((z) => z.k), ich = liste.indexOf('ich');
    dazu(rivalen.map((id) => [id]), RIVALEN);
    meine = [...liste.slice(0, Math.max(0, ich)).reverse(), ...liste.slice(ich + 1)].map((id) => [id]);
    region = besteDerRegion(state).map((id) => [id]);
  } else {
    const clubs = sortiert(state, rangKandidaten(state, 2), 2), heim = (meinClub(state) || {}).region;
    dazu(rivalen.map((id) => duo(state, spieler(state, id).teamId)), RIVALEN);
    meine = clubs.map((id) => duo(state, id));
    region = clubs.filter((id) => club(state, id).region === heim).map((id) => duo(state, id));
  }
  dazu(meine, ANGEBOT - 2);
  dazu(region, ANGEBOT);
  dazu(meine, ANGEBOT);
  return aus;
}
const follower = (state, ids) => summe(ids.map((id) => (spieler(state, id) || {}).followers || 0)) / ids.length;
const unsere = (state, mitspieler) => [state.userPlayerId, ...(mitspieler == null ? [] : [mitspieler])];

function showChance(state, rl, ids, mitspieler) {
  const mehr = Math.max(0, Math.log2(Math.max(1, follower(state, ids)) / Math.max(1, follower(state, unsere(state, mitspieler)))));
  return begrenzt(Math.round(70 - 25 * mehr + (istRivale(rl, ids) ? 12 : 0)), 10, 95);
}
const hype = (e) => Math.min(100, HYPE_START + summe(Object.keys(e.aktionen || {}).map((k) => HYPE[k] || 0)));

function showErtrag(state, rl, e, selbst = true) {
  const ich = (spieler(state, state.userPlayerId) || {}).followers || 0;
  const zuschauer = Math.round((follower(state, unsere(state, e.partner)) + follower(state, e.gegner)) * 0.035 * (0.5 + hype(e) / 100) * (1 + rivalitaet(rl, e.gegner) / 200) * (e.gegner.length === 2 ? 1.25 : 1));
  const neu = (anteil) => Math.round(Math.min(ich * 0.05 + 1000, zuschauer * anteil) * (selbst ? 1 : 0.5));
  // Without the real economy the hub multiplies its duel prizes by 30 as well.
  const mal = state.economy === 'real' ? 1 : 30, gage = Math.round(zuschauer * ERTRAG.gage / 100) * 100;
  return { zuschauer, sieg: { follower: neu(ERTRAG.sieg), geld: gage * (1 + ERTRAG.praemie) * mal }, niederlage: { follower: neu(ERTRAG.niederlage), geld: gage * mal } };
}

// ---- Answers ----
function antwort(state, rl, e) {
  if (wurf(state, 'antwort', e.id, e.tag) * 100 < e.chance) return { zu: true };
  const aus = (liste) => liste[Math.floor(wurf(state, 'grund', e.id, e.tag) * liste.length)];
  if (wurf(state, 'ersatz', e.id, e.tag) < 0.6) {
    for (let i = 1; i <= 7; i++) {
      const tag = plusTage(e.tag, i);
      if (planbar(state, rl, tag, ABENDE[e.art], e.id) === null && pruefe(state, { ...e, tag }) === null) return { zu: false, grund: aus(TERMIN), ersatz: tag };
    }
  }
  if (e.art === 'scrim' && gespielt(rl, 'scrim', e.tag, 14, (x) => x.gegner === e.gegner)) return { zu: false, grund: 'zuletzt', ersatz: null };
  const mehrFollower = e.art === 'show' && follower(state, e.gegner) > 1.5 * follower(state, unsere(state, e.partner));
  return { zu: false, grund: mehrFollower ? 'reichweite' : aus(['pause', 'turnier']), ersatz: null };
}

// Daily check: could this entry still be played on its day? null means yes, otherwise the reason.
function pruefe(state, e) {
  const mein = meinClub(state);
  if (!mein) return 'club';
  if (e.tag > saisonEnde(state)) return 'season';
  if (sperre(state, e.tag)) return 'locked';
  if (abwesend(state, e.tag)) return 'away';
  if (e.art === 'scrim') {
    if (e.meinClub !== mein.id) return 'club';
    if (kader(state, e.gegner).length < 3) return 'opponent';
    return aufstellung(state, e.tag) ? null : 'lineup';
  }
  if (e.partner != null) {
    if (e.meinClub !== mein.id) return 'club';
    const p = spieler(state, e.partner);
    if (!verfuegbar(p, e.tag) || p.teamId !== mein.id) return 'partner';
  }
  return e.gegner.every((id) => gegnerMoeglich(state, id) && verfuegbar(spieler(state, id), e.tag)) ? null : 'opponent';
}

module.exports = {
  GASTGEBER, ABST_START, RIVALE_SHOW, RIVALE_WORT, TEXT, LAENGE, FOKUS, STUFEN, HYPE, ABENDE, ABENDE_WOCHE, WOCHEN, OFFEN, GRUENDE,
  plusTage, tageBis, montag, zufall, spieler, club, meinClub, kader, staerke, partner, aufstellung, verfuegbar,
  turniere, sperre, freiAb, saisonEnde, letzterTag, abende, planbar,
  gruppe, scrimClubs, laune, scrimChance, scrimErtrag, bonusStufe, bonus,
  begegnungen, rivalenPunkte, bilanzen, rivalitaet, rivalenListe, istRivale, postPunkte, pauseBis, showFrei, PAUSE, ZOFF_MAX, ZOFF_WOCHE, STAND, gegnerMoeglich, rangStart, rangPflegen, rangWoche, rangNachShow, rangPlatz, duo,
  angebote, showChance, hype, showErtrag, antwort, pruefe,
};
