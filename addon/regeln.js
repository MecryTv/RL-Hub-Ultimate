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
const SHOW_LAENGE = { 3: 0.7, 5: 1, 7: 1 }; // viewers of a showmatch by its length
// Reasons for calling off an agreed showmatch. ab: share of my followers, sauer: days in which they accept less often, streit: points for the rivalry.
const ABSAGE = { krank: { ab: 0.005 }, turnier: { ab: 0, sauer: 30 }, technik: { ab: 0.01 }, lust: { ab: 0.02, streit: RIVALE_WORT } };
const KRANK = { pause: 60, gelogen: 0.02 }; // ill again within these days: nobody believes it
const TURNIER_NAH = 14;
const PAUSE = 30; // days without another showmatch against the same person
const ANGEBOT = 8;
// Points per post, by its tone in the hub. What others write about me counts a bit less than what I write.
const TON = { callout: 2, cocky: 1, respect: -1 };
const TON_ANDERE = 0.75;
const ZOFF_MAX = 10;
const ZOFF_WOCHE = 0.9;
const STAND = 6; // version of state.rlhu
// Points from which a brand knows me, is a regular and can have me as its ambassador, and what that adds to the money (sponsoren.js).
const BEZIEHUNG = [0, 2, 6, 15];
const MEHR = [0, 0, 0.1, 0.25];
// A partner that presents a showmatch
const PRAESENTIERT = { gage: 1.25, zuschauer: 1.1 };
// Bootcamps: price, chemistry, knowledge about every club of the group, XP, tournaments with extra strength
const CAMPS = [{ preis: 5000, abst: 20, wissen: 0, xp: 200, st: 0 }, { preis: 30000, abst: 40, wissen: 20, xp: 500, st: 1 }, { preis: 60000, abst: 60, wissen: 40, xp: 1000, st: 2 }];
const CAMP_PAUSE = 28; // days between two of them
const CAMP_VERTRAUEN = 50;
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
  absage: { krank: 'You reported sick.', turnier: 'The next tournament came first.', technik: 'There were technical problems.', lust: 'You did not feel like it.' },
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
// A whole row of random numbers, always the same one for the same words.
function wuerfel(...teile) {
  let s = Math.floor(zufall(teile.join('|')) * 4294967296);
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Does a running partner of the player or the club bring this benefit, or a brand the player is ambassador of? (partner.js, marken.js, sponsoren.js)
const hat = (rl, vorteil) => !!(rl && rl.partner) && ([rl.partner.ich, rl.partner.club].some((x) => x.plaetze.some((v) => v && v.st === 'laeuft' && v.v === vorteil)) || ((rl.sponsor || {}).botschafter || []).some((b) => b.v === vorteil));
// How well a brand knows the player: 0 new, 1 known, 2 regular, 3 ambassador
function stufe(rl, k) {
  const { marken, botschafter } = (rl && rl.sponsor) || { marken: {}, botschafter: [] }, p = (marken[k] || {}).p || 0;
  return botschafter.some((b) => b.k === k) ? 3 : p >= BEZIEHUNG[2] ? 2 : p >= BEZIEHUNG[1] ? 1 : 0;
}
// In careers without the real economy the hub multiplies its own prizes by 30.
const geldMal = (state) => (state.economy === 'real' ? 1 : 30);
const abendeWoche = (rl) => ABENDE_WOCHE + (hat(rl, 'abende') ? 1 : 0);

// ---- Players and clubs ----
const spieler = (state, id) => (state.players || []).find((p) => p.id === id) || null;
const club = (state, id) => (state.teams || []).find((c) => c.id === id) || null;
const meinClub = (state) => club(state, state.userTeamId);
const aktiv = (p) => !!p && !p.retired && p.teamId >= 0;
// Like the hub: from the first day on, and a campaign only takes the weekends.
const fehlt = (a, tag) => !!a && a.until >= tag && !(a.since > tag) && (!a.weekendsOnly || [0, 6].includes(new Date(zeit(tag)).getUTCDay()));
const verfuegbar = (p, tag) => aktiv(p) && !fehlt(p.absence, tag);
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
  ].filter(({ e }) => e.startDate).map(({ art, e }) => ({ art, name: e.name, von: e.startDate, bis: e.endDate || e.startDate, aus: e.stage === 'done', mit: ['duel', 'cup'].includes(art) || !Array.isArray(e.field) ? null : e.field.includes(state.userTeamId) })).sort((a, b) => a.von.localeCompare(b.von));
}
const sperre = (state, tag) => turniere(state).find((t) => tag >= t.von && tag <= t.bis) || null;
function freiAb(state, tag) {
  let s;
  while ((s = sperre(state, tag))) tag = plusTage(s.bis, 1);
  return tag;
}
// The Worlds are not always the last thing: there are the finals of the duels, and a World Cup every other season.
const saisonEnde = (state) => turniere({ ...state, intl: { cups: ((state.intl && state.intl.cups) || []).filter((c) => c.season == null || c.season === state.season) } }).map((e) => e.bis).sort().pop() || state.currentDate;
const letzterTag = (state) => [plusTage(montag(state.currentDate), WOCHEN * 7 - 1), saisonEnde(state)].sort()[0];

const belegt = (e) => OFFEN.includes(e.st) || e.st === 'played';
// An evening with Mans counts once, however many rounds there were.
const abende = (rl, tag, ohneId) => summe(rl.plan.filter((e) => e.id !== ohneId && belegt(e) && montag(e.tag) === montag(tag)).map((e) => ABENDE[e.art]))
  + ((rl.mans && rl.mans.tage) || []).filter((d) => montag(d) === montag(tag)).length;
const abwesend = (state, tag) => !verfuegbar(spieler(state, state.userPlayerId), tag);

// Can something be planned on this day? null means yes, otherwise the reason.
function planbar(state, rl, tag, kosten, ohneId, vorlauf = 2) {
  if (tag < plusTage(state.currentDate, vorlauf)) return 'soon';
  if (tag > letzterTag(state)) return 'late';
  if (sperre(state, tag)) return 'locked';
  if (rl.camp && rl.camp.montag === montag(tag)) return 'camp';
  if (rl.plan.some((e) => e.id !== ohneId && e.tag === tag && belegt(e))) return 'taken';
  if (rl.liga && (rl.liga.belegt || []).includes(tag)) return 'league';
  if (abwesend(state, tag)) return 'away';
  return abende(rl, tag, ohneId) + kosten > abendeWoche(rl) ? 'evenings' : null;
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
    - (g && g.clubs.includes(clubId) ? 15 : 0) - ((rl.strafe[clubId] || '') >= tag ? 10 : 0) + (hat(rl, 'zusagen') ? 10 : 0) + laune(state, clubId, tag);
  return begrenzt(Math.round(chance), 15, 95);
}

function scrimErtrag(bo, fokus, selbst, rl) {
  const f = LAENGE[bo] * (selbst ? 1 : hat(rl, 'sim') ? 0.75 : 0.5), x = (n) => Math.round(n * f);
  return {
    abst: x((fokus === 'team' ? 12 : 6) * (hat(rl, 'abst') ? 1.25 : 1)), wir: x((fokus === 'lesen' ? 40 : 20) + (hat(rl, 'wissen') ? 10 : 0)), sie: x(hat(rl, 'geheim') ? 10 : 20),
    xp: x((fokus === 'ich' ? 300 : 100) * (hat(rl, 'scrimxp') ? 1.5 : 1)), kickoff: fokus === 'kick',
  };
}

// Own staff (leute.js): has the analyst prepared my club for this opponent? One on level 0, three on level 2.
const vorbereitet = ({ team: t }, eventId, clubId) => !!t && !t.pause && t.leute.analyst != null && t.ziel.event === eventId && t.ziel.clubs.slice(0, t.leute.analyst + 1).includes(clubId);

const bonusStufe = (abst) => STUFEN.filter((s) => abst >= s).length;

// ---- A fixed 2v2 partner (W-0015) ----
// Chemistry per team mate, 0 to 100. It grows with every 2v2 played together and fades by one a week without one.
const CHEMIE = { spiel: 8, sieg: 4, hub: 6, woche: 1 };
const chemie = (rl, id) => Math.round((((rl && rl.chemie) || {})[id] || {}).c || 0);
const duoStaerke = (c) => (c >= 60 ? 2 : c >= 25 ? 1 : 0);
const duoZuschauer = (c) => Math.round(c * 0.2); // per cent more viewers
function chemieNach(rl, id, gewonnen, tag, n = CHEMIE.spiel) {
  const x = ((rl.chemie ||= {})[id] ||= { c: 0, spiele: 0, s: 0, n: 0, zuletzt: null });
  Object.assign(x, { c: Math.min(100, x.c + n + (gewonnen ? CHEMIE.sieg : 0)), spiele: x.spiele + 1, zuletzt: tag });
  x[gewonnen ? 's' : 'n']++;
}
function chemieWoche(rl, montag) {
  for (const x of Object.values(rl.chemie || {})) if (!x.zuletzt || plusTage(x.zuletzt, 7) < montag) x.c = Math.max(0, x.c - CHEMIE.woche);
}

// Extra strength for one player in one match. Only counts in 3v3 RLCS matches of my club, and in the league without the bootcamp.
// In a 2v2 showmatch: the chemistry with the partner, for both of us.
function bonus(state, rl, fx, playerId) {
  const ich = state.userTeamId, liga = !!fx && fx.rlhu != null && fx.stage === 'league';
  if (fx && fx.rlhu != null && fx.stage === 'showmatch' && fx.teamSize === 2) {
    const wir = ((fx.lineups || {})[ich] || []), partner = wir.find((id) => id !== state.userPlayerId);
    return wir.includes(playerId) && partner != null ? duoStaerke(chemie(rl, partner)) : 0;
  }
  if (!fx || (!liga && (fx.eventId == null || fx.duelId != null || fx.wcId != null || fx.kickoff)) || (fx.homeId !== ich && fx.awayId !== ich)) return 0;
  const gegner = fx.homeId === ich ? fx.awayId : fx.homeId, w = rl.wissen[gegner] || { wir: 0, sie: 0 };
  const in_ = (id) => ((club(state, id) || {}).playerIds || []).includes(playerId);
  // Scrims bring +3 at most, a bootcamp or the analyst one more.
  const camp = !liga && rl.campBonus && (rl.campBonus.rest > 0 || rl.campBonus.events.includes(fx.eventId)) ? 1 : 0;
  if (in_(ich)) return Math.min(3, bonusStufe(rl.abst) + (w.wir >= 80 ? 1 : 0)) + Math.max(camp, Number(!liga && vorbereitet(rl, fx.eventId, gegner)));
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

// How wide a text is in the small score board of the game (34 pixels, Bahnschrift), measured in the real font.
const zeichenBreite = (c) => (/[ !,.:;Iij|'1[\]`flt]/.test(c) ? 12 : /["()/\\{}*<>?_r]/.test(c) ? 16 : /[-7=JTY^cvyz]/.test(c) ? 18 : /[MNWmw@]/.test(c) ? 29 : /[A-Z&%#$]/.test(c) ? 24 : /[a-z0-9+~]/.test(c) ? 20 : /[\u00c0-\u024f]/.test(c) ? 24 : 36);
const TAFEL_PLATZ = 184;
// The names as they fit there: in full, the first word, or the longest one gets shorter until it fits.
function tafelName(namen) {
  const teile = namen.map((x) => [...x]), text = () => teile.map((x) => x.join('').trim()).join(' & '), passt = (x) => summe([...x].map(zeichenBreite)) <= TAFEL_PLATZ;
  const wort = namen[0].split(/[\s_]+/)[0];
  if (namen.length === 1 && !passt(text()) && wort.length > 3 && passt(wort)) return wort;
  while (!passt(text())) teile.reduce((x, y) => (y.length > x.length ? y : x)).pop();
  return text();
}
// Where players meet and not clubs, a side is called like its players, like the hub does it in its own 1v1 and 2v2. null for all other matches.
function seitenName(state, fx, clubId) {
  if (!fx || fx.rlhu == null || !['showmatch', 'mans'].includes(fx.stage)) return null;
  const namen = ((fx.lineups || {})[clubId] || []).map((id) => (spieler(state, id) || {}).name).filter(Boolean);
  if (!namen.length) return null;
  // Three names are too long, there it is the team of the captain.
  return namen.length > 2 ? { name: `Team ${namen[0]}`, abbrev: tafelName(namen.slice(0, 1)) } : { name: namen.join(' & '), abbrev: tafelName(namen) };
}
// What a match of ours is called in the cards between two games. null for all others.
const partieArt = (fx) => (fx && fx.rlhu != null ? { showmatch: `${fx.von || GASTGEBER} Showmatch`, scrim: 'Scrim', league: 'Ultimate League', mans: `${2 * fx.teamSize} Mans` }[fx.stage] || null : null);

// Until the day before, a showmatch also on the day itself, until its first game.
const absagbar = (state, e) => OFFEN.includes(e.st) && (e.tag > state.currentDate
  || (e.art === 'show' && e.tag === state.currentDate && state.pendingMatch == null && !(state.fixtures || []).some((f) => f.rlhu === e.id && f.games.length)));
// What calling off costs today for this reason, null if it is not possible. ab is a number of followers here.
function absage(state, rl, warum) {
  const heute = state.currentDate, gelogen = warum === 'krank' && !!rl.krank && tageBis(rl.krank, heute) < KRANK.pause;
  if (!Object.hasOwn(ABSAGE, warum) || (warum === 'turnier' && !turniere(state).some((x) => x.von > heute && x.von <= plusTage(heute, TURNIER_NAH)))) return null;
  return { ...ABSAGE[warum], ab: Math.round(((spieler(state, state.userPlayerId) || {}).followers || 0) * (gelogen ? KRANK.gelogen : ABSAGE[warum].ab)), gelogen };
}

function showChance(state, rl, ids, mitspieler) {
  const mehr = Math.max(0, Math.log2(Math.max(1, follower(state, ids)) / Math.max(1, follower(state, unsere(state, mitspieler)))));
  const nett = rl.team && !rl.team.pause && rl.team.leute.social != null && rl.team.ton === 'respekt' ? 5 : 0; // the social media manager
  const sauer = ids.some((id) => ((rl.strafe || {})[`p${id}`] || '') >= state.currentDate) ? 10 : 0; // called off for a tournament
  return begrenzt(Math.round(70 - sauer - 25 * mehr + (istRivale(rl, ids) ? 12 + (hat(rl, 'rivale') ? 15 : 0) : hat(rl, 'zusage') ? 10 : 0) + nett), 10, 95);
}
// Partners: the start is written down when a date is accepted (basis), a better clip when it is posted (extra).
// So hype stays if a partner leaves before the match. Until then rl decides what the window shows.
const hypeStart = (rl) => (hat(rl, 'hype') ? 30 : HYPE_START);
const hype = (e, rl) => Math.min(100, (e.basis ?? (OFFEN[1] === e.st || e.st === 'played' ? HYPE_START : hypeStart(rl))) + (e.extra || 0) + summe(Object.keys(e.aktionen || {}).map((k) => HYPE[k] || 0)));

function showErtrag(state, rl, e, selbst = true) {
  const ich = (spieler(state, state.userPlayerId) || {}).followers || 0;
  const zuschauer = Math.round((follower(state, unsere(state, e.partner)) + follower(state, e.gegner)) * 0.035 * (hat(rl, 'zuschauer') ? 1.2 : 1) * (e.marke ? PRAESENTIERT.zuschauer : 1) * (0.5 + hype(e, rl) / 100) * (1 + rivalitaet(rl, e.gegner) / 200) * (e.gegner.length === 2 ? 1.25 * (1 + duoZuschauer(chemie(rl, e.partner)) / 100) : 1) * ((SHOW_LAENGE[e.bo] ?? SHOW_LAENGE[3]) ?? 1));
  const neu = (anteil) => Math.round(Math.min(ich * 0.05 + 1000, zuschauer * anteil) * (selbst ? 1 : 0.5));
  const mal = geldMal(state), grund = zuschauer * ERTRAG.gage, rund = (n) => Math.round(n / 100) * 100, mehr = hat(rl, 'follower') ? 1.15 : 1;
  const gage = rund(grund * (hat(rl, 'gage') ? 1.5 : 1) * (e.marke ? PRAESENTIERT.gage : 1)), praemie = rund(grund) * ERTRAG.praemie * (hat(rl, 'praemie') ? 2 : 1);
  return {
    zuschauer, sieg: { follower: neu(ERTRAG.sieg * mehr), geld: (gage + praemie) * mal },
    niederlage: { follower: neu(ERTRAG.niederlage * mehr * (hat(rl, 'trost') ? 2.5 : 1)), geld: gage * mal },
  };
}

// ---- Bootcamp: a whole week with the team ----
const campPreis = (state, rl, ort) => Math.round(CAMPS[ort].preis * (hat(rl, 'rabatt') ? 0.8 : 1)) * geldMal(state);
// The weeks of the calendar. grund: null means the week can be booked, otherwise the reason.
function campWochen(state, rl) {
  const erste = montag(state.currentDate), letzter = letzterTag(state);
  return Array.from({ length: WOCHEN }, (_, i) => {
    const anfang = plusTage(erste, 7 * i), tage = Array.from({ length: 7 }, (_x, n) => plusTage(anfang, n)), turnier = tage.map((tag) => sperre(state, tag)).find(Boolean) || null;
    const grund = rl.camp && rl.camp.montag === anfang ? 'camp' : anfang < plusTage(state.currentDate, 2) ? 'soon' : turnier ? 'locked' : tage[6] > letzter ? 'late'
      : rl.plan.some((e) => OFFEN.includes(e.st) && montag(e.tag) === anfang) ? 'taken' : tage.some((tag) => abwesend(state, tag)) ? 'away'
        : rl.campEnde && anfang < plusTage(rl.campEnde, CAMP_PAUSE) ? 'rest' : null;
    return { montag: anfang, grund, turnier };
  });
}
function campErtrag(state, rl, ort) {
  const c = CAMPS[ort], g = gruppe(state);
  return { abst: c.abst + (hat(rl, 'camp') ? 20 : 0), wissen: g ? c.wissen : 0, clubs: g ? g.clubs : [], xp: c.xp, st: c.st };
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
  GASTGEBER, BEZIEHUNG, MEHR, stufe, ABST_START, RIVALE_SHOW, RIVALE_WORT, TEXT, LAENGE, FOKUS, STUFEN, HYPE, ABENDE, ABENDE_WOCHE, WOCHEN, OFFEN, GRUENDE,
  plusTage, tageBis, montag, zufall, wuerfel, spieler, club, meinClub, kader, staerke, partner, aufstellung, fehlt, verfuegbar,
  turniere, sperre, freiAb, saisonEnde, letzterTag, abende, planbar, hat, geldMal, abendeWoche, CAMPS, CAMP_PAUSE, CAMP_VERTRAUEN, campPreis, campWochen, campErtrag, abwesend,
  gruppe, scrimClubs, laune, scrimChance, scrimErtrag, bonusStufe, bonus, vorbereitet,
  CHEMIE, chemie, duoStaerke, duoZuschauer, chemieNach, chemieWoche,
  begegnungen, rivalenPunkte, bilanzen, rivalitaet, rivalenListe, istRivale, postPunkte, pauseBis, showFrei, PAUSE, ZOFF_MAX, ZOFF_WOCHE, STAND, gegnerMoeglich, rangStart, rangPflegen, rangWoche, rangNachShow, rangPlatz, duo,
  angebote, SHOW_LAENGE, ABSAGE, KRANK, TURNIER_NAH, absagbar, absage, seitenName, tafelName, partieArt, showChance, hype, hypeStart, showErtrag, antwort, pruefe,
};
