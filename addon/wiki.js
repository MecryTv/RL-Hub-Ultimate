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
    plaetze, slots, gruppen: (e.groups || []).map((g) => ({ name: kurz(g.prefix), seiten: g.seeds })), mvp: e.mvpId >= 0 ? e.mvpId : null,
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
    id: f.id, saison, tag: f.date, heim: seite(f.homeId), gast: seite(f.awayId), hs: f.homeWins, gs: f.awayWins, bo: f.bestOf,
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
  // A new career has no region of its own yet, then it is the one of the club.
  const daheim = s.userRegion || (clubs.get(s.userTeamId) || {}).region || null;
  const intl = s.intl || {};
  for (const n of intl.nations || []) seiten.set(`n${n.id}`, { name: n.name, nation: n.nation, spieler: [] });
  const gezeigt = (liste) => (liste || []).filter((e) => !e.skipped);
  for (const e of gezeigt(s.events)) turniere.push(turnier(e, nr, `${nr}-${e.mode ? 'd' : ''}${e.id}`, e.regionId || (e.kind === 'open' && !e.mode ? daheim : null), seiten));
  // After a move to another region the hub can have the same tournament in both lists.
  const eigene = new Set(turniere.map((t) => `${t.region} ${t.name}`));
  for (const [region, liste] of Object.entries(s.regionEvents || {})) for (const e of gezeigt(liste)) if (!eigene.has(`${region} ${e.name}`)) turniere.push(turnier(e, nr, `${nr}-r${e.id}`, region, seiten));
  const pokale = new Map((intl.cups || []).map((c) => [c.id, c.name]));
  // No scrims and showmatches (rlhu) and nothing from the hub's kickoff mode
  const partien = (s.fixtures || []).filter((f) => f.played && !f.kickoff && f.rlhu == null && (f.eventId ?? f.duelId ?? f.wcId) != null).map((f) => partie(f, nr, pokale));
  const spieler = (s.players || []).map((p) => ({ id: p.id, name: p.name, alter: p.age ?? null, club: clubs.has(p.teamId) ? p.teamId : null, werte: p.season || {} }));
  return { nr, daheim, bis: s.endDate || null, clubs, seiten, turniere, partien, spieler };
}

// The running season in the format of the archive. The hub leaves last season's tournaments in regionEvents.
function laufend(c) {
  const d = c.duels && (c.duels.season == null || c.duels.season === c.season) ? c.duels : {}, events = c.events || [];
  const beginn = events.map((e) => e.startDate).sort()[0];
  return {
    season: c.season, userRegion: c.userRegion, userTeamId: c.userTeamId, endDate: c.currentDate, teams: [...(c.teams || []), ...(d.sides || [])], players: c.players, fixtures: c.fixtures, events: [...events, ...(d.events || [])], intl: c.intl,
    regionEvents: Object.fromEntries(Object.entries(c.regionEvents || {}).map(([r, l]) => [r, l.filter((e) => beginn && e.startDate >= beginn)])),
  };
}

// ---- Our own parts of the save (rlhu) ----
// The Ultimate League of the running season, from liga-ablauf.js. Of the group stage the save only has the results of my group.
function liga(l) {
  if (!l || !l.termine || !l.div.some((d) => d.g)) return null;
  const { tage, ko } = l.termine, partien = [];
  const dazu = (id, tag, [a, b, hs, gs], bo) => { partien.push({ id, saison: l.season, tag, heim: a, gast: b, hs, gs, bo, turnier: null, pokal: 'Ultimate League', mvp: null, spiele: [], zeilen: [] }); return id; };
  l.letzte.forEach((zeilen, k) => zeilen.forEach((m, i) => dazu(`l-${k}-${i}`, tage[k], m, 5)));
  const div = l.div.map((d, i) => ({
    clubs: d.c,
    // The order is that of liga.js.
    gruppen: d.g.map((g, k) => ({
      name: 'ABCD'[k],
      tabelle: g.map((seite) => ({ seite, siege: d.tab[seite][1], niederlagen: d.tab[seite][2], punkte: d.tab[seite][3], diff: d.tab[seite][4], tore: d.tab[seite][5] })).sort((a, b) => b.punkte - a.punkte || b.diff - a.diff || b.tore - a.tore || a.seite - b.seite),
    })),
    baum: d.baum && d.baum.map((runde, k) => runde.map((m, n) => ({ a: m[0], b: m[1], stand: m[2] == null ? null : [m[2], m[3]], partie: m[2] == null ? null : dazu(`l${i}-${k}-${n}`, ko[k], m, k === 3 ? 7 : 5) }))),
  }));
  const statistik = Object.entries(l.st).map(([id, [spiele, tore, vorlagen, paraden]]) => ({ id: Number(id), spiele, tore, vorlagen, paraden })).sort((a, b) => b.tore - a.tore || a.spiele - b.spiele);
  return { jahr: String(l.jahr), teil: l.teil || null, saison: l.season, von: l.termine.los1, bis: ko[3], runden: ko, div, statistik, partien };
}
const ligaVon = (ix, club) => {
  if (!ix.liga) return null;
  const div = ix.liga.div.findIndex((d) => d.clubs.includes(club)), g = div < 0 ? null : ix.liga.div[div].gruppen.find((x) => x.tabelle.some((z) => z.seite === club));
  return g ? { div, gruppe: g.name, platz: g.tabelle.findIndex((z) => z.seite === club) + 1 } : null;
};
// The ratings of a player in 2, 4 and 6 Mans, from mans-ablauf.js. null if he does not play there.
function mans(c, id) {
  const { tab } = (c.rlhu && c.rlhu.mans) || {};
  if (!tab || !tab[id]) return null;
  return [0, 1, 2].map((n) => { const [r, , , runden = 1] = tab[id][n]; return runden ? { modus: `${2 * n + 2} Mans`, r, platz: 1 + Object.entries(tab).filter(([k, z]) => (z[n].length < 4 || z[n][3]) && (z[n][0] > r || (z[n][0] === r && Number(k) < id))).length } : null; }).filter(Boolean);
}

// The index. fruehere: earlier seasons, each one already through saison()
function sammle(c, fruehere = []) {
  const saisons = [...fruehere.filter((s) => s.nr < c.season), saison(laufend(c))].sort((a, b) => a.nr - b.nr);
  const ix = {
    heute: c.currentDate, saison: c.season, ich: c.userPlayerId ?? null, region: saisons.at(-1).daheim, regionen: new Map((c.regions || []).map((r) => [r.id, { name: r.name, kurz: r.short || r.id.toUpperCase() }])),
    ende: saisons.map((s) => [s.nr, s.bis]), clubs: new Map(), seiten: new Map(), spieler: new Map(), turniere: new Map(), partien: new Map(), vonSpieler: new Map(), vonSeite: new Map(), vonTurnier: new Map(),
  };
  const bekannt = (region) => (ix.regionen.has(region) ? region : null);
  for (const s of saisons) {
    for (const [id, x] of s.clubs) ix.clubs.set(id, { ...x, region: bekannt(x.region), kader: [], punkte: null, leiter: null, follower: null });
    for (const [id, x] of s.seiten) ix.seiten.set(id, x);
    for (const p of s.spieler) {
      const x = ix.spieler.get(p.id) || { id: p.id, werte: {}, enden: [] };
      // enden: the club at the end of every season, for the running one that is now
      ix.spieler.set(p.id, Object.assign(x, { name: p.name, alter: p.alter, club: s.nr === c.season ? p.club : undefined }));
      x.werte[s.nr] = p.werte;
      x.enden.push([s.nr, p.club]);
    }
    for (const t of s.turniere) {
      const r = ix.regionen.get(t.region);
      ix.turniere.set(t.key, { ...t, region: bekannt(t.region), voll: r ? `${t.name} ${r.kurz}` : t.name });
    }
  }
  for (const p of c.players || []) Object.assign(ix.spieler.get(p.id), { nation: p.nation || null, staerke: p.rating ?? null, follower: p.followers || null, seit: p.signedDate || null, titel: p.titles || [] });
  for (const p of ix.spieler.values()) if (p.club != null) ix.clubs.get(p.club).kader.push(p.id);
  for (const t of c.teams || []) if (ix.clubs.has(t.id)) Object.assign(ix.clubs.get(t.id), { punkte: (c.ranking || {})[t.id] ?? null, leiter: (t.manager && t.manager.name) || null, follower: t.followers || null });
  ix.liga = liga(c.rlhu && c.rlhu.liga);
  const dazu = (map, key, x) => { if (map.has(key)) map.get(key).push(x); else map.set(key, [x]); };
  for (const p of [...saisons.flatMap((s) => s.partien), ...(ix.liga ? ix.liga.partien : [])].sort((a, b) => klein(a.tag, b.tag) || a.id - b.id || 0)) {
    ix.partien.set(p.id, p);
    for (const z of p.zeilen) dazu(ix.vonSpieler, z.id, p);
    dazu(ix.vonSeite, p.heim, p);
    dazu(ix.vonSeite, p.gast, p);
    if (!ix.turniere.has(p.turnier)) p.turnier = null;
    else dazu(ix.vonTurnier, p.turnier, p);
  }
  return ix;
}

// ---- Players and clubs over time ----
const seiteVon = (p, id) => { const z = p.zeilen.find((x) => x.id === id); return z.seite ? p.gast : p.heim; };
const gewonnen = (p, seite) => (p.heim === seite ? p.hs > p.gs : p.gs > p.hs);

// Every club of a player in order, null for a time without one. Known from his matches, from the end of each season and from now.
function spur(ix, id) {
  const p = ix.spieler.get(id), l = [], ende = new Map(ix.ende);
  const drauf = (club, saison, tag) => {
    const z = l.at(-1), beleg = tag || ende.get(saison);
    if (z && z.club === club) Object.assign(z, { zuletzt: beleg, bis: tag || z.bis });
    else l.push({ club, saison, von: tag, bis: tag, zuerst: beleg, zuletzt: beleg });
  };
  for (const [nr, club] of p.enden) {
    for (const q of alle(ix.vonSpieler, id)) if (q.saison === nr && ix.clubs.has(seiteVon(q, id))) drauf(seiteVon(q, id), nr, q.tag);
    drauf(club, nr, null);
  }
  // The save only has the date of the last signing. It belongs to the current club if he has not been seen there before it, and nowhere else after it.
  const z = l.at(-1), davor = l.at(-2);
  if (p.club != null && z.club === p.club) {
    Object.assign(z, { jetzt: true, bis: null });
    if (p.seit && p.seit <= z.zuerst && !(davor && davor.zuletzt > p.seit)) Object.assign(z, { von: p.seit, tag: p.seit });
  }
  return l;
}
const stationen = (ix, id) => spur(ix, id).filter((z) => z.club != null).map(({ club, saison, von, bis, jetzt }) => ({ club, saison, von, bis, jetzt: !!jetzt }));

// von: null is without a club, undefined is unknown. Without a date and without a former club it is only the hub filling up a squad.
function wechsel(ix) {
  const l = [], saisonVon = (tag) => (ix.ende.find(([, bis]) => bis >= tag) || [ix.saison])[0];
  for (const id of ix.spieler.keys()) {
    spur(ix, id).forEach((z, i, wege) => {
      const von = i ? wege[i - 1].club : undefined;
      if (z.club != null && (z.tag || von != null)) l.push({ spieler: id, von, zu: z.club, tag: z.tag || null, saison: z.tag ? saisonVon(z.tag) : z.saison });
    });
  }
  return l.sort((a, b) => b.saison - a.saison || klein(b.tag || '', a.tag || '') || nachStaerke(ix)(a.spieler, b.spieler));
}
const nachStaerke = (ix) => (a, b) => (ix.spieler.get(b).staerke || 0) - (ix.spieler.get(a).staerke || 0);
const frueher = (ix, club) => [...ix.spieler.keys()].filter((id) => ix.spieler.get(id).club !== club && spur(ix, id).some((z) => z.club === club)).sort(nachStaerke(ix));

// ---- Tournaments ----
const STUFEN = 'SAB';
const stufe = (t) => (['worlds', 'major'].includes(t.art) ? 'S' : t.art === 'duell' ? 'B' : 'A');
// With 16 sides everybody who goes out in the same round shares the place. Points and money of the hub follow the same rule.
const GETEILT = [[3, 4], [5, 6], [7, 8], [9, 12], [13, 16]];
const platz = (t, eintrag) => (t.plaetze.length === 16 && GETEILT.find(([a, b]) => eintrag.platz >= a && eintrag.platz <= b)) || [eintrag.platz, eintrag.platz];
const finale = (t) => t.slots.find((x) => x.id === 'P-final' && x.sieger != null);
const mitPlatz = (t, n) => (t.fertig && t.plaetze.find((x) => x.platz === n) || { seite: null }).seite;
const sieger = (t) => { const f = finale(t); return f ? f.sieger : mitPlatz(t, 1); };
const zweiter = (t) => { const f = finale(t); return f ? (f.a === f.sieger ? f.b : f.a) : mitPlatz(t, 2); };
const topf = (t) => t.plaetze.reduce((n, x) => n + x.preis, 0);

const neueste = (a, b) => klein(b.bis, a.bis);
const laufende = (ix) => [...ix.turniere.values()].filter((t) => !t.fertig && t.von <= ix.heute && t.bis >= ix.heute);
const kommende = (ix, region = ix.region) => [...ix.turniere.values()].filter((t) => !t.fertig && t.von > ix.heute && (!t.region || t.region === region)).sort((a, b) => klein(a.von, b.von));
const gespielte = (ix) => [...ix.turniere.values()].filter((t) => t.fertig && sieger(t) != null).sort(neueste);

// Placements: { turnier, seite, eintrag }, newest first
const mitEintrag = (ix, paare) => paare.map(([t, seite]) => ({ turnier: t, seite, eintrag: t.fertig && t.plaetze.find((x) => x.seite === seite) })).filter((r) => r.eintrag).sort((a, b) => neueste(a.turnier, b.turnier));
const clubErgebnisse = (ix, id) => mitEintrag(ix, [...ix.turniere.values()].map((t) => [t, id]));
function spielerErgebnisse(ix, id) {
  const bei = new Map();
  for (const p of alle(ix.vonSpieler, id)) if (p.turnier) bei.set(ix.turniere.get(p.turnier), seiteVon(p, id));
  // In 1v1 and 2v2 the places name the players, even where the save has no matches.
  for (const t of ix.turniere.values()) if (t.modus < 3) for (const x of t.plaetze) if (ix.seiten.has(x.seite) && ix.seiten.get(x.seite).spieler.includes(id)) bei.set(t, x.seite);
  return mitEintrag(ix, [...bei]);
}
const besser = (a, b) => STUFEN.indexOf(stufe(a.turnier)) - STUFEN.indexOf(stufe(b.turnier)) || a.eintrag.platz - b.eintrag.platz;
const groesste = (liste, n = 10) => { const beste = [...liste].sort(besser).slice(0, n); return liste.filter((r) => beste.includes(r)); };
const letzte = (ix, r) => alle(ix.vonTurnier, r.turnier.key).filter((p) => p.heim === r.seite || p.gast === r.seite).at(-1) || null;
// Who really played for this side
const aufstellung = (ix, key, seite) => summe(alle(ix.vonTurnier, key), seite).sort((a, b) => b.spiele - a.spiele).slice(0, 4).map((x) => x.id);

const RUNDEN = ['open', 'win', 'elim', 'dec'];
const gruppen = (t) => t.gruppen.map((g) => {
  const slots = t.slots.filter((x) => x.id.startsWith(`${g.name}-`) && x.sieger != null);
  const tabelle = g.seiten.map((seite) => {
    const dabei = slots.filter((x) => x.a === seite || x.b === seite), siege = dabei.filter((x) => x.sieger === seite).length;
    return { seite, siege, niederlagen: dabei.length - siege };
  }).sort((a, b) => b.siege - a.siege || a.niederlagen - b.niederlagen);
  return { name: g.name, tabelle, runden: RUNDEN.map((art) => ({ art, slots: slots.filter((x) => x.id.startsWith(`${g.name}-${art}`)) })).filter((r) => r.slots.length) };
});

// The playoffs from the final backwards. A half is a semifinal with the upper match and the quarterfinal that lead to it, the quarterfinal comes with its lower match.
function baum(t) {
  const s = new Map(t.slots.map((x) => [x.id, x])), f = s.get('P-final');
  if (!f || !t.slots.some((x) => x.id.startsWith('P-') && (x.a ?? x.b) != null)) return null;
  const davor = (x, runde) => (x && x.von.map((id) => s.get(id)).find((y) => y && y.runde === runde)) || undefined;
  return { finale: f, haelften: f.von.map((id) => s.get(id)).filter(Boolean).map((halb) => { const viertel = davor(halb, 'quarter'); return { halb, oben: davor(halb, 'upper'), viertel, unten: davor(viertel, 'lower') }; }) };
}

// ---- Matches ----
// The sum per player, best scorer first. With seite only those who played for it.
function summe(partien, seite) {
  const m = new Map();
  for (const p of partien) {
    for (const z of p.zeilen) {
      if (seite !== undefined && (z.seite ? p.gast : p.heim) !== seite) continue;
      const x = m.get(z.id) || { id: z.id, spiele: 0, tore: 0, vorlagen: 0, paraden: 0, schuesse: 0 };
      x.spiele += p.spiele.length;
      for (const k of ['tore', 'vorlagen', 'paraden', 'schuesse']) x[k] += z[k];
      m.set(z.id, x);
    }
  }
  return [...m.values()].sort((a, b) => b.tore - a.tore);
}
function rekorde(ix) {
  const r = { tore: null, paraden: null, sieg: null };
  for (const p of ix.partien.values()) {
    // Alone or in twos there are many more goals, that would hide every record of the teams.
    if (p.turnier && ix.turniere.get(p.turnier).modus < 3) continue;
    for (const k of ['tore', 'paraden']) for (const z of p.zeilen) if (z[k] > (r[k] ? r[k].n : 0)) r[k] = { n: z[k], spieler: z.id, partie: p };
    for (const [a, b] of p.spiele) if (Math.abs(a - b) > (r.sieg ? r.sieg.stand[0] - r.sieg.stand[1] : 0)) r.sieg = { stand: [Math.max(a, b), Math.min(a, b)], seite: a > b ? p.heim : p.gast, partie: p };
  }
  return r;
}
// Two players on different sides, newest match first. null if they have never met.
function duell(ix, a, b) {
  const partien = alle(ix.vonSpieler, a).filter((p) => { const x = p.zeilen.find((z) => z.id === a), y = p.zeilen.find((z) => z.id === b); return y && x.seite !== y.seite; }).reverse();
  const siege = partien.filter((p) => gewonnen(p, seiteVon(p, a))).length;
  return partien.length ? { partien, siege, niederlagen: partien.length - siege } : null;
}
function gegner(ix, id, n = 4) {
  const oft = new Map();
  for (const p of alle(ix.vonSpieler, id)) { const ich = p.zeilen.find((z) => z.id === id); for (const z of p.zeilen) if (z.seite !== ich.seite) oft.set(z.id, (oft.get(z.id) || 0) + 1); }
  return [...oft].sort((a, b) => b[1] - a[1]).slice(0, n).map(([g]) => ({ id: g, ...duell(ix, id, g) }));
}
const anDiesemTag = (ix) => [...ix.partien.values()].filter((p) => p.turnier && p.tag < ix.heute && p.tag.slice(5) === ix.heute.slice(5)).reverse();

// ---- Lists ----
function rangliste(ix) {
  const l = [...ix.clubs.values()].filter((c) => c.punkte > 0).sort((a, b) => b.punkte - a.punkte || a.id - b.id);
  return l.map((club) => ({ club, platz: 1 + l.filter((x) => x.punkte > club.punkte).length }));
}
const nackt = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function suche(ix, text, n = 8) {
  const q = nackt(text.trim());
  if (!q) return [];
  ix.register ||= [
    ...[...ix.spieler.values()].map((p) => ({ typ: 'spieler', id: p.id, name: p.name, rang: p.staerke || 0 })),
    ...[...ix.clubs.values()].map((c) => ({ typ: 'club', id: c.id, name: c.name, rang: 60 + (c.punkte || 0) })),
    ...(ix.liga ? ix.liga.div.map((_, i) => ({ typ: 'liga', id: i, name: ['Ultimate League', { fall: 'Fall', spring: 'Spring' }[ix.liga.teil], `${ix.liga.jahr}, Division ${i + 1}`].filter(Boolean).join(' '), rang: 80 - i })) : []),
    ...[...ix.turniere.values()].map((t) => ({ typ: 'turnier', id: t.key, name: `${t.voll} ${t.jahr}`, rang: stufe(t) === 'S' ? 90 : 50 })),
  ].map((x) => ({ ...x, nackt: nackt(x.name) }));
  return ix.register.filter((x) => x.nackt.includes(q)).sort((a, b) => b.nackt.startsWith(q) - a.nackt.startsWith(q) || b.rang - a.rang).slice(0, n);
}

module.exports = {
  saison, sammle, stationen, wechsel, frueher, stufe, platz, sieger, zweiter, topf, laufende, kommende, gespielte, clubErgebnisse, spielerErgebnisse, besser, groesste, letzte, aufstellung, gruppen, baum,
  summe, rekorde, duell, gegner, anDiesemTag, rangliste, nachStaerke, suche, ligaVon, mans,
};
