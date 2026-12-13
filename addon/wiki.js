'use strict';
// Turns the hub's data into the index of the wiki: clubs, players, tournaments and matches, and what follows from them.
// No page, no side effects. What the save does not know is null or missing in here, and the page leaves it out.

const SEITE = 90000; // from here on an id is a side in 1v1 and 2v2, or a nation, and never a club
const klein = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const alle = (map, key) => map.get(key) || [];

// ---- One season ----
function turnier(e, saison, key, region, seiten) {
  const kurz = (id) => id.replace(/^E\d+/, '');
  const plaetze = e.mode
    ? (e.placings || []).map((x) => {
      const seite = x.teamId ?? `${key}:${x.place}`; // in the other regions a side has no id
      if (!seiten.has(seite)) seiten.set(seite, { name: x.name, spieler: x.playerIds || [] });
      return { seite, platz: x.place, punkte: null, preis: x.prize || 0 };
    })
    : (e.standings || []).map((x) => ({ seite: x.teamId, platz: x.placement, punkte: x.points ?? null, preis: x.prize || 0 }));
  const slots = (e.slots || []).map((x) => {
    const a = x.teamA ?? null, sieger = x.winner ?? null;
    return {
      id: kurz(x.id), runde: x.stage, bo: x.bestOf, a, b: x.teamB ?? null, sieger, partie: x.fixtureId ?? null,
      // Which matches the two sides come from
      von: [x.a, x.b].map((q) => (q && q.from ? kurz(q.from) : null)),
      stand: sieger == null || x.winsW == null ? null : a === sieger ? [x.winsW, x.winsL] : [x.winsL, x.winsW],
    };
  });
  return {
    key, saison, art: e.mode && e.kind === 'open' ? 'duell' : e.kind, modus: e.mode || 3, name: e.name, region,
    von: e.startDate, bis: e.endDate, jahr: String(e.endDate).slice(0, 4), fertig: e.stage === 'done', bo: [e.groupBestOf, e.playoffBestOf, e.finalBestOf],
    plaetze, slots, gruppen: (e.groups || []).map((g) => ({ name: kurz(g.prefix), seiten: g.seeds })), meister: e.championId ?? null, mvp: e.mvpId >= 0 ? e.mvpId : null,
    bild: (e.visual && e.visual.poster) || null,
  };
}

function partie(f, saison, pokale) {
  const zeilen = new Map(), seite = (id) => (f.wcId != null ? `n${id}` : id);
  for (const g of f.games || []) {
    [g.homeLines, g.awayLines].forEach((liste, k) => (liste || []).forEach((z) => {
      if (!(z.id >= 0)) return;
      const x = zeilen.get(z.id) || { id: z.id, seite: k, tore: 0, vorlagen: 0, paraden: 0, schuesse: 0, punkte: 0 };
      x.tore += z.goals || 0; x.vorlagen += z.assists || 0; x.paraden += z.saves || 0; x.schuesse += z.shots || 0; x.punkte += z.points || 0;
      zeilen.set(z.id, x);
    }));
  }
  return {
    id: f.id, saison, tag: f.date, runde: f.stage, heim: seite(f.homeId), gast: seite(f.awayId), hs: f.homeWins, gs: f.awayWins, bo: f.bestOf,
    turnier: f.duelId != null ? `${saison}-d${f.duelId}` : f.eventId != null ? `${saison}-${f.eventId}` : null, pokal: f.wcId != null ? pokale.get(f.wcId) || null : null,
    mvp: f.mvpId >= 0 ? f.mvpId : null, spiele: (f.games || []).map((g) => [g.homeGoals, g.awayGoals, !!g.overtime]), zeilen: [...zeilen.values()],
  };
}

// A season as the archive of the hub has it, reduced to what the wiki shows.
function saison(s) {
  const nr = s.season, clubs = new Map(), seiten = new Map(), turniere = [];
  for (const c of s.teams || []) {
    if (c.id < SEITE && !c.national) clubs.set(c.id, { id: c.id, name: c.name, logo: c.logo || null, region: c.region || null });
    else if (!c.national) seiten.set(c.id, { name: c.name, spieler: c.playerIds || [] });
  }
  const intl = s.intl || {};
  for (const n of intl.nations || []) seiten.set(`n${n.id}`, { name: n.name, nation: n.nation, spieler: [] });
  const gezeigt = (liste) => (liste || []).filter((e) => !e.skipped);
  for (const e of gezeigt(s.events)) turniere.push(turnier(e, nr, `${nr}-${e.mode ? 'd' : ''}${e.id}`, e.regionId || (e.kind === 'open' && !e.mode && s.userRegion) || null, seiten));
  // After a move to another region the hub can have the same tournament in both lists.
  const eigene = new Set(turniere.map((t) => `${t.region} ${t.name}`));
  for (const [region, liste] of Object.entries(s.regionEvents || {})) for (const e of gezeigt(liste)) if (!eigene.has(`${region} ${e.name}`)) turniere.push(turnier(e, nr, `${nr}-r${e.id}`, region, seiten));
  const pokale = new Map((intl.cups || []).map((c) => [c.id, c.name]));
  // No scrims and showmatches (rlhu) and nothing from the hub's kickoff mode
  const partien = (s.fixtures || []).filter((f) => f.played && !f.kickoff && f.rlhu == null && (f.eventId ?? f.duelId ?? f.wcId) != null).map((f) => partie(f, nr, pokale));
  const spieler = (s.players || []).map((p) => ({ id: p.id, name: p.name, alter: p.age ?? null, club: clubs.has(p.teamId) ? p.teamId : null, werte: p.season || {} }));
  return { nr, bis: s.endDate || null, clubs, seiten, turniere, partien, spieler };
}

// The running season in the format of the archive. The hub leaves last season's tournaments in regionEvents.
function laufend(c) {
  const d = c.duels && (c.duels.season == null || c.duels.season === c.season) ? c.duels : {}, events = c.events || [];
  const beginn = events.map((e) => e.startDate).sort()[0];
  return {
    season: c.season, userRegion: c.userRegion, endDate: c.currentDate, teams: [...(c.teams || []), ...(d.sides || [])], players: c.players, fixtures: c.fixtures, events: [...events, ...(d.events || [])], intl: c.intl,
    regionEvents: Object.fromEntries(Object.entries(c.regionEvents || {}).map(([r, l]) => [r, l.filter((e) => beginn && e.startDate >= beginn)])),
  };
}

// The index. fruehere: earlier seasons, each one already through saison()
function sammle(c, fruehere = []) {
  const saisons = [...fruehere.filter((s) => s.nr < c.season), saison(laufend(c))].sort((a, b) => a.nr - b.nr);
  const ix = {
    heute: c.currentDate, saison: c.season, ich: c.userPlayerId ?? null, region: c.userRegion || null, regionen: new Map((c.regions || []).map((r) => [r.id, { name: r.name, kurz: r.short || r.id.toUpperCase() }])),
    ende: saisons.map((s) => [s.nr, s.bis]), clubs: new Map(), seiten: new Map(), spieler: new Map(), turniere: new Map(), partien: new Map(), vonSpieler: new Map(), vonSeite: new Map(), vonTurnier: new Map(),
  };
  for (const s of saisons) {
    for (const [id, x] of s.clubs) ix.clubs.set(id, { ...x, kader: [], punkte: null, leiter: null, follower: null });
    for (const [id, x] of s.seiten) ix.seiten.set(id, x);
    for (const p of s.spieler) {
      const x = ix.spieler.get(p.id) || { id: p.id, werte: {}, enden: [] };
      // enden: the club at the end of every season, for the running one that is now
      ix.spieler.set(p.id, Object.assign(x, { name: p.name, alter: p.alter, club: s.nr === c.season ? p.club : undefined }));
      x.werte[s.nr] = p.werte;
      x.enden.push([s.nr, p.club]);
    }
    for (const t of s.turniere) {
      const r = t.region && ix.regionen.get(t.region);
      ix.turniere.set(t.key, { ...t, voll: r ? `${t.name} ${r.kurz}` : t.name });
    }
  }
  for (const p of c.players || []) Object.assign(ix.spieler.get(p.id), { nation: p.nation || null, staerke: p.rating ?? null, follower: p.followers || null, seit: p.signedDate || null, titel: p.titles || [] });
  for (const p of ix.spieler.values()) if (p.club != null) ix.clubs.get(p.club).kader.push(p.id);
  for (const t of c.teams || []) if (ix.clubs.has(t.id)) Object.assign(ix.clubs.get(t.id), { punkte: (c.ranking || {})[t.id] ?? null, leiter: (t.manager && t.manager.name) || null, follower: t.followers || null });
  const dazu = (map, key, x) => { if (map.has(key)) map.get(key).push(x); else map.set(key, [x]); };
  for (const p of saisons.flatMap((s) => s.partien).sort((a, b) => klein(a.tag, b.tag) || a.id - b.id)) {
    ix.partien.set(p.id, p);
    for (const z of p.zeilen) dazu(ix.vonSpieler, z.id, p);
    dazu(ix.vonSeite, p.heim, p);
    dazu(ix.vonSeite, p.gast, p);
    if (!ix.turniere.has(p.turnier)) p.turnier = null;
    else dazu(ix.vonTurnier, p.turnier, p);
  }
  return ix;
}

module.exports = { saison, sammle };
