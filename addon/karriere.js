'use strict';
// Rechnet aus dem Spielstand aus, was das Profil zeigt. Ohne Nebenwirkung und ohne Sprache.
// Läuft im Hauptprozess (Titel fürs Spiel) und im Hub-Fenster (Anzeige).

// rang: Reihenfolge, in der der Hub den höchsten Titel bestimmt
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

// Alle Saisons im gleichen Format, die älteste zuerst.
function saisonsVon(state, archiv) {
  const flach = (regionen) => Object.values(regionen || {}).flat();
  const alte = (archiv || []).filter((h) => h && h.season < state.season).map((h) => ({
    nr: h.season, events: h.events.filter((e) => !e.mode), duelle: h.events.filter((e) => e.mode), andere: flach(h.regionEvents),
    fixtures: h.fixtures || [], clubAmEnde: h.userTeamId, teams: h.teams || [], players: h.players || [],
  }));
  const events = state.events || [];
  // Der Hub lässt in regionEvents Turniere der Vorsaison stehen.
  const beginn = events.map((e) => e.startDate).sort()[0];
  const jetzt = {
    nr: state.season, events, duelle: (state.duels && state.duels.events) || [], andere: beginn ? flach(state.regionEvents).filter((e) => e.startDate >= beginn) : [],
    fixtures: state.fixtures || [], clubAmEnde: state.userTeamId, teams: state.teams || [], players: state.players || [],
  };
  return [...alte, jetzt].sort((a, b) => a.nr - b.nr).map((s) => ({ ...s, jahr: jahrVon(s.events.find((e) => e.kind === 'worlds')) }));
}

// Für welchen Club hat der eigene Spieler dieses Turnier gespielt?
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
  return saisons.flatMap((s) => s.duelle.flatMap((e) => {
    const p = (e.placings || []).find((x) => (x.playerIds || []).includes(ich));
    if (!p) return [];
    const andererId = p.playerIds.find((id) => id !== ich);
    const bekannt = s.players.find((x) => x.id === andererId);
    const eigener = (s.players.find((x) => x.id === ich) || {}).name;
    const partner = e.mode === 2 ? (bekannt ? bekannt.name : String(p.name || '').split(' & ').find((n) => n !== eigener)) : null;
    return [{ modus: `${e.mode}v${e.mode}`, finale: e.kind === 'finals', platz: p.place, saison: s.nr, jahr: jahrVon(e), datum: e.startDate, partner: partner || null }];
  }));
}

function duelTitel(state, archiv) {
  if (state.userPlayerId == null) return [];
  const titel = duellePlaetze(saisonsVon(state, archiv), state.userPlayerId).flatMap((d) => {
    const arten = d.finale ? ['worlds_contender', ...(d.platz === 1 ? ['worlds_champion'] : [])] : ['contender', ...(d.platz === 1 ? ['regional_champion'] : [])];
    return arten.map((k) => ({
      key: `rlhu:${d.modus}:${k}:${d.jahr}`,
      // Rocket League hat für diese beiden Siege eigene Titel.
      id: k === 'worlds_champion' ? `RLCS_2026_${d.modus}_World_Champion` : TITEL[k].id,
      text: `RLCS ${d.jahr} ${d.modus} ${TITEL[k].text}`,
      modus: d.modus, stufe: TITEL[k].stufe, jahr: d.jahr, saison: d.saison, turnier: `${d.modus} ${d.finale ? 'Worlds' : 'Open'}`, datum: d.datum,
    }));
  });
  return titel.filter((t, i) => titel.findIndex((x) => x.key === t.key) === i);
}

const austragungsort = (event) => (/^(.*?)\s+Major$/.exec(event.name || '') || [])[1];

// Welchen Titel vergibt der Hub für diesen Platz?
function titelFuerPlatz(event, platz) {
  if (event.kind === 'worlds') return platz === 1 ? 'worlds_champion' : 'worlds_contender';
  if (event.kind === 'major') return platz === 1 ? 'major_champion' : 'major_contender';
  if (event.kind === 'open') return platz === 1 ? 'regional_champion' : platz <= 16 ? 'contender' : 'challenger';
  return null;
}

function clubTitel(spieler, gespielt) {
  return (spieler.titles || []).filter((t) => !t.id && TITEL[t.k]).map((t) => {
    const art = TITEL[t.k];
    const quelle = gespielt.find((g) => g.jahr === t.y && titelFuerPlatz(g.event, g.platz) === t.k && (!t.h || austragungsort(g.event) === t.h));
    return {
      key: `k:${t.k}:${t.y}:${t.h || ''}`,
      id: t.h === 'Paris' ? art.id.replace('Major_1', 'Major_2') : art.id,
      text: `RLCS ${t.y} ${t.h ? t.h + ' ' : ''}${art.text}`,
      modus: '3v3', stufe: art.stufe, jahr: t.y, saison: quelle ? quelle.saison : null, turnier: quelle ? quelle.event.name : null, datum: quelle ? quelle.event.startDate : '',
    };
  });
}

// Der gewählte Titel, sonst der, den der Hub von selbst nimmt: der höchste 3v3-Titel.
function aktiverTitel(state, titel) {
  const gewaehlt = state.locker && titel.find((t) => t.key === state.locker.title);
  if (gewaehlt) return gewaehlt.key;
  const rang = (t) => TITEL[t.key.split(':')[1]].rang;
  const hoechster = titel.filter((t) => t.modus === '3v3').reduce((a, b) => (!a || rang(b) > rang(a) || (rang(b) === rang(a) && b.jahr >= a.jahr) ? b : a), null);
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
    // Der Hub zählt die laufende Saison erst am Ende zur Karriere dazu.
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

function profil(state, archiv, { starter } = {}) {
  const saisons = saisonsVon(state, archiv);
  const ich = state.userPlayerId;
  const gespielt = ich == null ? [] : saisons.flatMap((s) => s.events.filter((e) => e.stage === 'done').sort(zeitlich).flatMap((event) => {
    const clubId = clubImTurnier(s, event, ich);
    const platz = clubId == null ? null : platzVon(event, clubId);
    if (!platz) return [];
    const club = s.teams.find((t) => t.id === clubId) || (state.teams || []).find((t) => t.id === clubId) || {};
    return [{ event, platz, clubId, club: club.name || null, logo: club.logo || null, saison: s.nr, jahr: s.jahr }];
  }));
  const eigener = ichVon(state, saisons, gespielt);
  const titel = eigener && [...clubTitel(eigener.spieler, gespielt), ...duelTitel(state, archiv)]
    .sort((a, b) => String(a.datum).localeCompare(String(b.datum)) || a.stufe - b.stufe);
  return { ich: eigener, team: teamVon(state, saisons, starter), titel, aktiv: titel && aktiverTitel(state, titel) };
}

module.exports = { profil, duelTitel };
