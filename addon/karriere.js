'use strict';
// Works out from the save what the profile shows. No side effects, no language.
// Runs in the main process (titles for the game) and in the hub window (display).

// rang: the order in which the hub picks the highest title
const TITEL = {
  challenger: { stufe: 0, rang: 1, id: 'RLCS_2026_Challenger', text: 'Challenger' },
  contender: { stufe: 0, rang: 2, id: 'RLCS_2026_Contender', text: 'Contender' },
  regional_champion: { stufe: 1, rang: 4, id: 'RLCS_2026_Regional_Champion', text: 'Regional Champion' },
  major_contender: { stufe: 2, rang: 6, id: 'RLCS_2026_Major_1_Contender', text: 'Major Contender' },
  major_champion: { stufe: 3, rang: 13, id: 'RLCS_2026_Major_1_Champion', text: 'Major Champion' },
  worlds_contender: { stufe: 4, rang: 8, id: 'RLCS_2026_World_Championship_Contender', text: 'World Championship Contender' },
  worlds_champion: { stufe: 5, rang: 14, id: 'RLCS_2026_World_Champion', text: 'World Champion' },
};
const WERTE = ['games', 'wins', 'mvps', 'goals', 'shots', 'assists', 'saves'];

const zeitlich = (a, b) => String(a.startDate).localeCompare(String(b.startDate));
const jahrVon = (e) => Number(String((e && (e.endDate || e.startDate)) || '').slice(0, 4)) || null;

// All seasons in the same format, oldest first.
function saisonsVon(state, archiv) {
  const flach = (regionen) => Object.values(regionen || {}).flat();
  const alte = (archiv || []).filter((h) => h && h.season < state.season).map((h) => ({
    nr: h.season, events: h.events.filter((e) => !e.mode), duelle: h.events.filter((e) => e.mode), andere: flach(h.regionEvents),
    fixtures: h.fixtures || [], clubAmEnde: h.userTeamId, teams: h.teams || [], players: h.players || [],
  }));
  const events = state.events || [];
  const duelle = state.duels && (state.duels.season == null || state.duels.season === state.season) ? state.duels.events : null;
  // The hub leaves last season's tournaments in regionEvents.
  const beginn = events.map((e) => e.startDate).sort()[0];
  const jetzt = {
    nr: state.season, events, duelle: duelle || [], andere: beginn ? flach(state.regionEvents).filter((e) => e.startDate >= beginn) : [],
    fixtures: state.fixtures || [], clubAmEnde: state.userTeamId, teams: state.teams || [], players: state.players || [],
  };
  return [...alte, jetzt].sort((a, b) => a.nr - b.nr).map((s) => ({ ...s, jahr: jahrVon(s.events.find((e) => e.kind === 'worlds')) }));
}

// Which club did the own player play this tournament for?
function clubImTurnier(saison, event, ich) {
  if (!saison.fixtures.length) return saison.clubAmEnde;
  const stimmen = new Map();
  const zaehle = (id, n) => stimmen.set(id, (stimmen.get(id) || 0) + n);
  for (const f of saison.fixtures) {
    if (f.eventId !== event.id || !f.userPlayed) continue;
    const dabei = (zeilen) => (f.games || []).some((g) => (g[zeilen] || []).some((z) => z.id === ich));
    if (dabei('homeLines')) zaehle(f.homeId, 100);
    else if (dabei('awayLines')) zaehle(f.awayId, 100);
    else { zaehle(f.homeId, 1); zaehle(f.awayId, 1); }
  }
  if (!stimmen.size) return null;
  const hoechste = Math.max(...stimmen.values());
  const beste = [...stimmen].filter(([, n]) => n === hoechste).map(([id]) => id);
  if (beste.length === 1) return beste[0];
  return beste.includes(saison.clubAmEnde) ? saison.clubAmEnde : null;
}

const platzVon = (event, club) => ((event.standings || []).find((x) => x.teamId === club) || {}).placement || null;

function duellePlaetze(saisons, ich) {
  const plaetze = saisons.flatMap((s) => s.duelle.flatMap((e) => {
    const p = (e.placings || []).find((x) => (x.playerIds || []).includes(ich));
    if (!p) return [];
    const andererId = p.playerIds.find((id) => id !== ich);
    const bekannt = s.players.find((x) => x.id === andererId);
    const eigener = (s.players.find((x) => x.id === ich) || {}).name;
    const partner = e.mode === 2 ? (bekannt ? bekannt.name : String(p.name || '').split(' & ').find((n) => n !== eigener)) : null;
    return [{ modus: `${e.mode}v${e.mode}`, finale: e.kind === 'finals', platz: p.place, saison: s.nr, jahr: jahrVon(e), datum: e.startDate, partner: partner || null }];
  }));
  // Wins also stay in the player record, even for seasons the hub has not archived.
  const jetzt = saisons[saisons.length - 1];
  const spieler = jetzt.players.find((x) => x.id === ich);
  for (const sieg of (spieler && spieler.duels && spieler.duels.titles) || []) {
    const modus = `${sieg.mode}v${sieg.mode}`, finale = sieg.kind === 'finals';
    if (!jetzt.jahr || plaetze.some((p) => p.saison === sieg.season && p.modus === modus && p.finale === finale)) continue;
    const jahr = jetzt.jahr - (jetzt.nr - sieg.season);
    // The record has no date. This one only puts the win in the right order: Opens in summer, finals at the end.
    plaetze.push({ modus, finale, platz: 1, saison: sieg.season, jahr, datum: `${jahr}-${finale ? '09' : '07'}-0${sieg.mode}`, partner: null });
  }
  return plaetze;
}

function duelTitel(state, archiv) {
  if (state.userPlayerId == null) return [];
  const titel = duellePlaetze(saisonsVon(state, archiv), state.userPlayerId).flatMap((d) => {
    const arten = d.finale ? ['worlds_contender', ...(d.platz === 1 ? ['worlds_champion'] : [])] : ['contender', ...(d.platz === 1 ? ['regional_champion'] : [])];
    return arten.map((k) => ({
      key: `rlhu:${d.modus}:${k}:${d.jahr}`,
      // Rocket League has its own titles for these two wins.
      id: k === 'worlds_champion' ? `RLCS_2026_${d.modus}_World_Champion` : TITEL[k].id,
      text: `RLCS ${d.jahr} ${d.modus} ${TITEL[k].text}`,
      modus: d.modus, stufe: TITEL[k].stufe, jahr: d.jahr, saison: d.saison, turnier: `${d.modus} ${d.finale ? 'Worlds' : 'Open'}`, datum: d.datum,
    }));
  });
  return titel.filter((t, i) => titel.findIndex((x) => x.key === t.key) === i);
}

const austragungsort = (event) => (/^(.*?)\s+Major$/.exec(event.name || '') || [])[1];

// Which title does the hub award for this placement?
function titelFuerPlatz(event, platz) {
  if (event.kind === 'worlds') return platz === 1 ? 'worlds_champion' : 'worlds_contender';
  if (event.kind === 'major') return platz === 1 ? 'major_champion' : 'major_contender';
  if (event.kind === 'open') return platz === 1 ? 'regional_champion' : platz <= 16 ? 'contender' : 'challenger';
  return null;
}

// The hub awards 3v3 titles only for the current season. What it missed before is added from the tournaments you played.
function clubTitel(spieler, gespielt) {
  const vergeben = (spieler.titles || []).filter((t) => !t.id && TITEL[t.k]);
  const schluessel = (t) => `k:${t.k}:${t.y}:${t.h || ''}`;
  const alle = new Map(vergeben.map((t) => [schluessel(t), t]));
  for (const g of gespielt) {
    const major = g.event.kind === 'major', h = austragungsort(g.event);
    // Without a clear host the hub may have awarded this title under another name.
    if (major && !h) continue;
    const t = { k: titelFuerPlatz(g.event, g.platz), y: g.jahr, ...(major && { h }) };
    if (t.k && t.y && !alle.has(schluessel(t))) alle.set(schluessel(t), { ...t, nachgetragen: true });
  }
  return [...alle].map(([key, t]) => {
    const art = TITEL[t.k];
    const quelle = gespielt.find((g) => g.jahr === t.y && titelFuerPlatz(g.event, g.platz) === t.k && (!t.h || austragungsort(g.event) === t.h));
    return {
      key, nachgetragen: !!t.nachgetragen,
      id: t.h === 'Paris' ? art.id.replace('Major_1', 'Major_2') : art.id,
      text: `RLCS ${t.y} ${t.h ? t.h + ' ' : ''}${art.text}`,
      modus: '3v3', stufe: art.stufe, jahr: t.y, saison: quelle ? quelle.saison : null, turnier: quelle ? quelle.event.name : null, datum: quelle ? quelle.event.startDate : '',
    };
  });
}

// The chosen title, otherwise the one the hub picks by itself: the highest 3v3 title.
function aktiverTitel(state, titel) {
  const gewaehlt = state.locker && titel.find((t) => t.key === state.locker.title);
  if (gewaehlt) return gewaehlt.key;
  const rang = (t) => TITEL[t.key.split(':')[1]].rang;
  const hoechster = titel.filter((t) => t.modus === '3v3' && !t.nachgetragen).reduce((a, b) => (!a || rang(b) > rang(a) || (rang(b) === rang(a) && b.jahr >= a.jahr) ? b : a), null);
  return hoechster && hoechster.key;
}

function bester(art, plaetze) {
  const mit = plaetze.filter((p) => p.platz);
  if (!mit.length) return { art, platz: null, anzahl: 0, clubs: [], name: null, saison: null, partner: null };
  const platz = Math.min(...mit.map((p) => p.platz));
  const gleich = mit.filter((p) => p.platz === platz);
  const clubs = [];
  for (const { club } of gleich) {
    if (!club) continue;
    const da = clubs.find((c) => c.name === club);
    if (da) da.anzahl++; else clubs.push({ name: club, anzahl: 1 });
  }
  const letzter = gleich[gleich.length - 1];
  return { art, platz, anzahl: gleich.length, clubs, name: letzter.name, saison: letzter.saison, partner: letzter.partner || null };
}

function stationenVon(gespielt, state) {
  const reihe = [];
  for (const g of gespielt) {
    const letzte = reihe[reihe.length - 1];
    if (letzte && letzte.id === g.clubId) letzte.bis = g.event.name;
    else reihe.push({ id: g.clubId, club: g.club, logo: g.logo, saisonVon: g.saison, bis: g.event.name, aktuell: false });
  }
  const jetzt = (state.teams || []).find((t) => t.id === state.userTeamId);
  let letzte = reihe[reihe.length - 1];
  if (jetzt && (!letzte || letzte.id !== jetzt.id)) reihe.push(letzte = { id: jetzt.id, club: jetzt.name, logo: jetzt.logo, saisonVon: state.season });
  if (jetzt) Object.assign(letzte, { bis: null, aktuell: true });
  return reihe.reverse();
}

function ichVon(state, saisons, gespielt) {
  const spieler = (state.players || []).find((p) => p.id === state.userPlayerId);
  if (!spieler) return null;
  const duelle = duellePlaetze(saisons, spieler.id);
  const wm = (modus) => duelle.filter((d) => d.finale && d.modus === modus);
  const clubArt = (kind) => gespielt.filter((g) => g.event.kind === kind).map((g) => ({ platz: g.platz, club: g.club, name: g.event.name, saison: g.saison }));
  const werte = (...quellen) => Object.fromEntries(WERTE.map((w) => [w, quellen.reduce((n, q) => n + (Number(q && q[w]) || 0), 0)]));
  const mvps = {};
  for (const a of spieler.awards || []) if (a.kind === 'mvp') mvps[a.season] = (mvps[a.season] || 0) + 1;
  return {
    spieler,
    plaetze: [bester('worlds1v1', wm('1v1')), bester('worlds2v2', wm('2v2')), ...['open', 'major', 'worlds', 'lcq'].map((k) => bester(k, clubArt(k)))],
    // The hub only adds the current season to the career once it has ended.
    statistik: { saison: werte(spieler.season), karriere: werte(spieler.career, spieler.season), duelle: werte(spieler.duels && spieler.duels.stats) },
    saisonMvp: (state.honours || []).filter((h) => String(h).includes(`MVP: ${spieler.name} (`)).map((h) => Number((/\d+/.exec(h) || [])[0])).filter(Boolean),
    auszeichnungen: Object.entries(mvps).map(([saison, anzahl]) => ({ saison: Number(saison), anzahl })).sort((a, b) => b.saison - a.saison),
    stationen: stationenVon(gespielt, state),
  };
}

function teamVon(state, saisons, starter) {
  const club = (state.teams || []).find((t) => t.id === state.userTeamId);
  if (!club) return null;
  const turniere = saisons.flatMap((s) => [...s.events, ...s.andere]
    .map((e) => ({ name: e.name, art: e.kind, saison: s.nr, platz: e.stage === 'done' ? platzVon(e, club.id) : null, datum: e.startDate }))
    .filter((t, i, alle) => t.platz && alle.findIndex((x) => x.name === t.name && x.platz) === i));
  turniere.sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
  const dabei = (e) => [...(e.field || []), ...(e.standings || [])].some((x) => (x && typeof x === 'object' ? x.teamId : x) === club.id);
  const laufend = (state.events || []).find((e) => !['done', 'pending'].includes(e.stage) && dabei(e));
  const punkte = (state.ranking || {})[club.id];
  const rangIn = (teams) => (punkte == null ? null : 1 + teams.filter((t) => ((state.ranking || {})[t.id] || 0) > punkte).length);
  const startet = starter || [...(club.lineup || []), state.userPlayerId];
  return {
    club, punkte: punkte == null ? null : punkte, rang: rangIn(state.teams), rangRegion: rangIn(state.teams.filter((t) => t.region === club.region)),
    kader: (club.playerIds || []).map((id) => state.players.find((p) => p.id === id)).filter(Boolean)
      .map((p) => ({ id: p.id, name: p.name, rating: p.rating, start: startet.includes(p.id), ich: p.id === state.userPlayerId }))
      .sort((a, b) => b.start - a.start || b.rating - a.rating),
    plaetze: ['worlds', 'major', 'open', 'lcq'].map((k) => bester(k, turniere.filter((t) => t.art === k))).filter((b) => b.platz),
    turniere, laeuft: laufend ? { name: laufend.name, art: laufend.kind, stand: laufend.stage } : null,
  };
}

function gespielteTurniere(state, saisons) {
  const ich = state.userPlayerId;
  return ich == null ? [] : saisons.flatMap((s) => s.events.filter((e) => e.stage === 'done').sort(zeitlich).flatMap((event) => {
    const clubId = clubImTurnier(s, event, ich);
    const platz = clubId == null ? null : platzVon(event, clubId);
    if (!platz) return [];
    const club = s.teams.find((t) => t.id === clubId) || (state.teams || []).find((t) => t.id === clubId) || {};
    return [{ event, platz, clubId, club: club.name || null, logo: club.logo || null, saison: s.nr, jahr: s.jahr }];
  }));
}

// Titles the hub does not know: 1v1, 2v2 and 3v3 from earlier seasons. titel.js brings them into the game.
// Titles of the Ultimate League (liga-ablauf.js). Rocket League has no look of its own for them, they borrow that of an RLCS title.
const ligaTitel = (state) => ((state.rlhu && state.rlhu.liga && state.rlhu.liga.titel) || []).map((t) => {
  const art = TITEL[t.k === 'meister' ? 'worlds_champion' : 'regional_champion'];
  return { key: ['rlhu:liga', t.k, t.div, t.jahr, t.teil].filter((x) => x != null).join(':'), id: art.id, text: t.text, modus: 'League', stufe: art.stufe, jahr: t.jahr, saison: t.season, turnier: 'Ultimate League', datum: t.datum };
});

// Goal of the month, when it was mine (replays.js monat).
const MONATE = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const tdmTitel = (state) => ((state.rlhu && state.rlhu.replays && state.rlhu.replays.tdm) || []).filter((x) => x.ich).map((x) => {
  const [jahr, mon] = x.monat.split('-').map(Number);
  return { key: `rlhu:tdm:${x.monat}`, id: TITEL.regional_champion.id, text: `Goal of the Month ${MONATE[mon - 1]} ${jahr}`, modus: 'Replay', stufe: TITEL.regional_champion.stufe, jahr, saison: state.season, turnier: 'Goal of the Month', datum: x.datum };
});

// Titles from the records of the replays (W-0020), noted by replays-ablauf.js.
const REKORD_TITEL = { rakete: 'Rocket Shot', hattrick: 'Hat-trick', finalflieger: 'Final Flyer', hundert: '100 Career Goals' };
const rekordTitel = (state) => ((state.rlhu && state.rlhu.replays && state.rlhu.replays.titel) || []).filter((x) => REKORD_TITEL[x.k]).map((x) => ({
  key: `rlhu:rek:${x.k}`, id: TITEL.regional_champion.id, text: REKORD_TITEL[x.k], modus: 'Replay', stufe: TITEL.regional_champion.stufe,
  jahr: Number(String(x.datum).slice(0, 4)) || null, saison: x.saison ?? state.season, turnier: 'Records', datum: x.datum,
}));

function zusatzTitel(state, archiv) {
  const spieler = (state.players || []).find((p) => p.id === state.userPlayerId);
  if (!spieler) return [];
  return [...clubTitel(spieler, gespielteTurniere(state, saisonsVon(state, archiv))).filter((t) => t.nachgetragen), ...duelTitel(state, archiv), ...ligaTitel(state), ...tdmTitel(state), ...rekordTitel(state)];
}

function profil(state, archiv, { starter } = {}) {
  const saisons = saisonsVon(state, archiv);
  const gespielt = gespielteTurniere(state, saisons);
  const eigener = ichVon(state, saisons, gespielt);
  const titel = eigener && [...clubTitel(eigener.spieler, gespielt), ...duelTitel(state, archiv), ...ligaTitel(state), ...tdmTitel(state), ...rekordTitel(state)]
    .sort((a, b) => String(a.datum).localeCompare(String(b.datum)) || a.stufe - b.stufe);
  return { ich: eigener, team: teamVon(state, saisons, starter), titel, aktiv: titel && aktiverTitel(state, titel) };
}

module.exports = { profil, zusatzTitel };
