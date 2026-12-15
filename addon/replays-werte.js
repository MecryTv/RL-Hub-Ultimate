'use strict';
// What the replay pages show, worked out from the recordings in rl.replays. No DOM, so the tests can use it too.
// An entry: { kurz (replays.js auswerten), fx: snapshot of the series, spiel: snapshot of the game, saison, wertung, stern, weg }.

const NOTEN = [[9.5, 'A+'], [8.5, 'A'], [7.5, 'B+'], [6.5, 'B'], [5.5, 'C+'], [4.5, 'C'], [3.5, 'D']];
// The hub's points of a game: about 350 is an average game, 700 a great one.
const note = (punkte) => Math.max(1, Math.min(10, Math.round((2 + (punkte || 0) / 90) * 10) / 10));
const buchstabe = (n) => (NOTEN.find(([grenze]) => n >= grenze) || [0, 'F'])[1];
const ARTEN = ['rlcs', 'liga', 'scrim', 'show', 'mans'];
const artVon = (stage) => ({ league: 'liga', mans: 'mans', scrim: 'scrim', showmatch: 'show' })[stage] || 'rlcs';
const schluessel = (name) => String(name || '').normalize('NFKD').replace(/[^\w]/g, '').toLowerCase();
const mittel = (liste) => (liste.length ? liste.reduce((a, b) => a + b, 0) / liste.length : 0);
const rund = (n, stellen = 0) => Math.round(n * 10 ** stellen) / 10 ** stellen;

// The entries of rl.replays as series, newest first.
function serien(rl, art = 'alle') {
  const spiele = (rl && rl.replays && rl.replays.spiele) || {};
  const nach = new Map();
  for (const [key, e] of Object.entries(spiele)) {
    if (!e || !e.fx) continue;
    const n = Number(key.split('-')[1]);
    const s = nach.get(e.fx.id) || { id: e.fx.id, fx: e.fx, spiele: [] };
    s.spiele.push({ n, key, e });
    if (n >= Math.max(...s.spiele.map((x) => x.n))) s.fx = e.fx;
    nach.set(e.fx.id, s);
  }
  return [...nach.values()]
    .map((s) => ({ ...s, spiele: s.spiele.sort((a, b) => a.n - b.n), stern: s.spiele.some((x) => x.e.stern), art: artVon(s.fx.stage) }))
    .filter((s) => art === 'alle' || (art === 'stern' ? s.stern : s.art === art))
    .sort((a, b) => String(b.fx.date).localeCompare(String(a.fx.date)) || b.id - a.id);
}

// My team in the recording: the team of "me", or of the side the hub calls ours.
const meinTeam = (k) => (k.ich != null && k.spieler[k.ich] ? k.spieler[k.ich].team : 0);

// One row per player: the hub's line of that game (by name) and the values of the recording.
function spielerWerte(e) {
  const k = e.kurz, zeilen = (e.spiel && e.spiel.zeilen) || [], team = meinTeam(k);
  return k.spieler.map((s, i) => {
    const z = zeilen.find((x) => schluessel(x.name) === schluessel(s.name));
    const n = z && note(z.points);
    return {
      i, name: s.name, ich: s.ich, wir: s.team === team, id: z ? z.id : null,
      tore: z ? z.goals || 0 : s.tore, vorlagen: z ? z.assists || 0 : s.vorlagen, paraden: z ? z.saves || 0 : null, schuesse: z ? z.shots || 0 : null,
      boostMin: s.boostMin, kmh: s.kmh, note: n || null, buchstabe: n ? buchstabe(n) : null,
    };
  });
}

// Two or three remarks of the coach, from the recording compared with the team mates, and a drill of the hub's training.
// Drills: rings, saving, shooting, dribbling, parkour (DRILL_ORDER of the hub).
function trainer(e) {
  const k = e.kurz;
  if (k.ich == null) return null;
  const ich = k.spieler[k.ich], werte = spielerWerte(e)[k.ich], mit = k.spieler.filter((s, i) => i !== k.ich && s.team === ich.team);
  const schnitt = (f) => (mit.length ? mittel(mit.map(f)) : null);
  const gut = [], ab = [];
  if (ich.zonen[2] >= 40) gut.push({ text: 'Strong going forward: {n} % of the time in attack.', w: { n: ich.zonen[2] }, g: ich.zonen[2] });
  if (ich.tore >= 2) gut.push({ text: '{n} goals in this game.', w: { n: ich.tore }, g: 60 + ich.tore });
  if (ich.ueberschall >= 30) gut.push({ text: 'Fast: {n} % of the time at supersonic speed.', w: { n: ich.ueberschall }, g: ich.ueberschall });
  if (ich.luft >= 12) gut.push({ text: 'Often in the air: {n} % of the time.', w: { n: ich.luft }, g: ich.luft + 10 });
  if (werte.paraden >= 3) gut.push({ text: '{n} saves, you held the back.', w: { n: werte.paraden }, g: 50 + werte.paraden });
  // Goals against us while I was in their half.
  const weg = k.tore.filter((g) => g.team !== ich.team && g.weg && g.weg.includes(k.ich)).length, gegen = k.tore.filter((g) => g.team !== ich.team).length;
  if (weg && weg * 2 >= gegen) ab.push({ text: 'Out of position: at {n} of {m} goals against your team you were in their half.', w: { n: weg, m: gegen }, g: 80, uebung: 'saving' });
  if (werte.schuesse >= 3 && werte.tore / werte.schuesse < 0.2) ab.push({ text: 'Few shots go in: {n} of {m}.', w: { n: werte.tore, m: werte.schuesse }, g: 70, uebung: 'shooting' });
  const boost = schnitt((s) => s.boostMin);
  if (boost && ich.boostMin > boost * 1.3) ab.push({ text: 'A lot of boost used: {n} per minute, your team mates {m}.', w: { n: ich.boostMin, m: Math.round(boost) }, g: 60, uebung: 'parkour' });
  const kontakte = schnitt((s) => s.beruehrungen);
  if (kontakte && ich.beruehrungen < kontakte * 0.7) ab.push({ text: 'Few touches: {n}, your team mates {m}.', w: { n: ich.beruehrungen, m: Math.round(kontakte) }, g: 55, uebung: 'dribbling' });
  if (ich.luft < 4) ab.push({ text: 'Hardly in the air: {n} % of the time.', w: { n: ich.luft }, g: 40, uebung: 'rings' });
  const nach = (a, b) => b.g - a.g;
  gut.sort(nach); ab.sort(nach);
  // Two remarks fit next to the drill: one strength and one weakness, or two of the same kind.
  const punkte = [...gut.slice(0, ab.length ? 1 : 2), ...ab].slice(0, 2);
  return { punkte: punkte.map(({ text, w }) => ({ text, w, gut: gut.some((x) => x.text === text) })), uebung: ab.length ? ab[0].uebung : null };
}

// My values per game, oldest first, for the form curve.
function form(rl, saison = null) {
  const liste = [];
  for (const s of serien(rl).reverse()) {
    for (const { e } of s.spiele) {
      if (saison != null && e.saison !== saison) continue;
      const k = e.kurz;
      if (k.ich == null) continue;
      const w = spielerWerte(e)[k.ich];
      liste.push({ datum: e.fx.date, event: e.fx.event, art: artVon(e.fx.stage), note: w.note, kmh: w.kmh, quote: w.schuesse ? Math.round((100 * w.tore) / w.schuesse) : null, paraden: w.paraden, luft: k.spieler[k.ich].luft, zonen: k.spieler[k.ich].zonen });
    }
  }
  return liste;
}

// What changed between the first and the last third of the games, the biggest changes first.
function veraenderung(liste) {
  if (liste.length < 6) return [];
  const drittel = Math.floor(liste.length / 3), vorn = liste.slice(0, drittel), hinten = liste.slice(-drittel);
  const schnitt = (teil, f) => mittel(teil.map(f).filter((x) => x != null));
  const raus = [];
  const kmh = rund(schnitt(hinten, (x) => x.kmh) - schnitt(vorn, (x) => x.kmh));
  if (Math.abs(kmh) >= 3) raus.push({ text: kmh > 0 ? 'Faster: {n} km/h more on average than at the start.' : 'Slower: {n} km/h less on average than at the start.', w: { n: Math.abs(kmh) }, gut: kmh > 0, g: Math.abs(kmh) * 3 });
  const n = rund(schnitt(hinten, (x) => x.note) - schnitt(vorn, (x) => x.note), 1);
  if (Math.abs(n) >= 0.5) raus.push({ text: n > 0 ? 'Better rating: up {n} on average.' : 'Weaker rating: down {n} on average.', w: { n: Math.abs(n) }, gut: n > 0, g: Math.abs(n) * 20 });
  const p = rund(schnitt(hinten, (x) => x.paraden) - schnitt(vorn, (x) => x.paraden), 1);
  if (Math.abs(p) >= 0.5) raus.push({ text: p > 0 ? 'More saves: {n} more per game.' : 'Fewer saves: {n} less per game.', w: { n: Math.abs(p) }, gut: p > 0, g: Math.abs(p) * 15 });
  const vorne = rund(schnitt(hinten, (x) => x.zonen[2]) - schnitt(vorn, (x) => x.zonen[2]));
  if (Math.abs(vorne) >= 5) raus.push({ text: vorne > 0 ? 'More in attack: {n} % more of the time.' : 'More at the back: {n} % less of the time in attack.', w: { n: Math.abs(vorne) }, gut: null, g: Math.abs(vorne) });
  return raus.sort((a, b) => b.g - a.g).slice(0, 3).map(({ g, ...x }) => x);
}

// The games against one rival that have a recording, and what they show about him.
function rivale(rl, id, name) {
  const spiele = serien(rl).flatMap((s) => s.spiele.map((x) => ({ ...x, fx: s.fx })))
    .filter(({ e }) => (e.spiel && e.spiel.zeilen || []).some((z) => z.id === id && !z.wir) || e.kurz.spieler.some((s) => schluessel(s.name) === schluessel(name) && s.team !== meinTeam(e.kurz)));
  let tore = 0, kmh = [], paraden = 0;
  const szenen = [];
  for (const { e, key, n } of spiele) {
    const er = e.kurz.spieler.findIndex((s) => schluessel(s.name) === schluessel(name));
    if (er >= 0) { tore += e.kurz.spieler[er].tore; kmh.push(e.kurz.spieler[er].kmh); }
    const z = (e.spiel && e.spiel.zeilen || []).find((x) => x.id === id);
    if (z) paraden += z.saves || 0;
    for (const s of e.kurz.szenen || []) if (s.spieler === e.kurz.ich) szenen.push({ ...s, key, n, fx: e.fx });
  }
  return { spiele, tore, kmh: kmh.length ? Math.round(mittel(kmh)) : null, paraden, szenen: szenen.sort((a, b) => (b.wert || 0) - (a.wert || 0)).slice(0, 3) };
}

// Season review: my best scenes, the game with my best rating, and how my rating grew.
function rueckblick(rl, saison, wertungJetzt) {
  const eintraege = serien(rl).flatMap((s) => s.spiele.map((x) => ({ ...x, fx: s.fx }))).filter(({ e }) => e.saison === saison);
  const szenen = eintraege.flatMap(({ e, key, n }) => (e.kurz.szenen || []).filter((s) => s.spieler === e.kurz.ich).map((s) => ({ ...s, key, n, fx: e.fx })))
    .sort((a, b) => (b.wert || 0) - (a.wert || 0)).slice(0, 10);
  let bestes = null;
  for (const x of eintraege) {
    if (x.e.kurz.ich == null) continue;
    const w = spielerWerte(x.e)[x.e.kurz.ich];
    if (w.note != null && (!bestes || w.note > bestes.note)) bestes = { ...x, note: w.note, buchstabe: w.buchstabe, tore: w.tore };
  }
  const frueh = eintraege.map((x) => x.e).filter((e) => e.wertung != null).sort((a, b) => String(a.fx.date).localeCompare(String(b.fx.date)))[0];
  return { spiele: eintraege.length, szenen, bestes, wertung: frueh ? [frueh.wertung, wertungJetzt] : null };
}

// Goal of the month: every goal of a month in all recordings, mine and everyone else's.
// Value: km/h / 10, +6 from the air, +4 in a final, +2 in a semi-final. The best one so far is the candidate, the first of equals wins.
const BONUS = { final: 4, grand_final: 4, semi: 2 };
function monatsTore(r, monat) {
  const alle = [];
  for (const [key, e] of Object.entries((r && r.spiele) || {})) {
    if (!e.fx || !e.kurz || !String(e.fx.date).startsWith(monat)) continue;
    for (const g of e.kurz.tore || []) if ((e.kurz.spieler || [])[g.schuetze]) alle.push({ wert: (g.kmh || 0) / 10 + (g.luft ? 6 : 0) + (BONUS[e.fx.stage] || 0), key, t: g.t, g, e });
  }
  return alle;
}
const kandidat = (r, monat) => monatsTore(r, monat).reduce((a, b) => (!a || b.wert > a.wert ? b : a), null);

// ---- Duo connection (W-0022) ----
// In a 2v2 of mine, who set up whom: ich = goals of my partner after my pass, er = mine after his. null if it was no 2v2 or the partner is unknown.
function verbindung(e) {
  const k = e && e.kurz;
  if (!k || k.ich == null) return null;
  const team = meinTeam(k), wir = k.spieler.map((s, i) => (s.team === team ? i : -1)).filter((i) => i >= 0);
  if (wir.length !== 2) return null;
  const p = wir.find((i) => i !== k.ich), id = spielerWerte(e)[p].id;
  if (id == null) return null;
  const n = (schuetze, vorlage) => (k.tore || []).filter((g) => g.schuetze === schuetze && g.vorlage === vorlage).length;
  return { id, ich: n(p, k.ich), er: n(k.ich, p) };
}

// ---- Homework of the coach (W-0018): the drill of the first weakness, as a goal the next recordings can check ----
const AUFGABE = {
  saving: 'Stand right: no goal against while you are in their half.',
  shooting: 'Finish: at least one in four of your shots goes in.',
  parkour: 'Save boost: no more per minute than your team mates.',
  dribbling: 'Be on the ball: at least as many touches as your team mates.',
  rings: 'Fly more: at least 6 % of the time in the air.',
};
// true or false, null when the game says nothing about it (no team mates to compare with, no shot).
function erfuellt(uebung, e) {
  const k = e && e.kurz;
  if (!k || k.ich == null) return null;
  const ich = k.spieler[k.ich], mit = k.spieler.filter((s, i) => i !== k.ich && s.team === ich.team), w = spielerWerte(e)[k.ich];
  if (uebung === 'saving') return !(k.tore || []).some((g) => g.team !== ich.team && (g.weg || []).includes(k.ich));
  if (uebung === 'shooting') return w.schuesse ? w.tore / w.schuesse >= 0.25 : null;
  if (uebung === 'parkour') return mit.length ? ich.boostMin <= mittel(mit.map((s) => s.boostMin)) : null;
  if (uebung === 'dribbling') return mit.length ? ich.beruehrungen >= mittel(mit.map((s) => s.beruehrungen)) : null;
  if (uebung === 'rings') return ich.luft >= 6;
  return null;
}

// ---- Personal records (W-0020), from my goals in all recordings. The first of equals stays. ----
const REKORDE = ['tempo', 'hoehe', 'anstoss', 'tore', 'luftFinale', 'paraden', 'hundert', 'letzte'];
function rekorde(rl, karriereTore = 0) {
  const beste = {};
  const nimm = (art, wert, x, besser = (a, b) => a > b) => { if (wert != null && wert !== '' && !Number.isNaN(wert) && (!beste[art] || besser(wert, beste[art].wert))) beste[art] = { art, wert, ...x }; };
  const frueher = (a, b) => a < b;
  for (const s of serien(rl).reverse()) for (const { e, key, n } of s.spiele) {
    const k = e.kurz;
    if (!k || k.ich == null || !k.spieler[k.ich]) continue;
    const x = { key, n, fx: s.fx }, tore = [...(k.tore || [])].sort((a, b) => a.t - b.t), ot = k.verlaengerung ? tore.at(-1) : null, final = /final/i.test(s.fx.stage || '');
    let vorher = 300;
    for (const g of tore) {
      const regulaer = g !== ot && Number.isFinite(g.uhr);
      if (g.schuetze === k.ich) {
        nimm('tempo', g.kmh || null, { ...x, t: g.t });
        nimm('hoehe', g.hoehe ? Math.round(g.hoehe / 10) / 10 : null, { ...x, t: g.t });
        if (regulaer && vorher - g.uhr >= 0) nimm('anstoss', vorher - g.uhr, { ...x, t: g.t }, frueher);
        if (g.luft && final) nimm('luftFinale', String(s.fx.date), { ...x, t: g.t }, frueher);
        if (regulaer && g.uhr === 0) nimm('letzte', String(s.fx.date), { ...x, t: g.t }, frueher);
      }
      if (regulaer) vorher = g.uhr;
    }
    nimm('tore', tore.filter((g) => g.schuetze === k.ich).length || null, x);
    nimm('paraden', spielerWerte(e)[k.ich].paraden || null, x);
  }
  beste.hundert = { art: 'hundert', wert: karriereTore, erreicht: karriereTore >= 100 };
  return REKORDE.map((art) => beste[art] || null);
}
// Titles that records bring, for the profile.
function rekordTitel(liste) {
  const von = (art) => liste.find((x) => x && x.art === art);
  return [
    (von('tempo') || {}).wert >= 140 && 'rakete',
    (von('tore') || {}).wert >= 3 && 'hattrick',
    von('luftFinale') && 'finalflieger',
    (von('hundert') || {}).erreicht && 'hundert',
  ].filter(Boolean);
}

// ---- Scouting (W-0019): what the recordings know about a club. null below two games against it. ----
function scouting(rl, club) {
  const reihen = serien(rl).filter((s) => s.fx.gegner === club);
  const spiele = reihen.flatMap((s) => s.spiele).filter(({ e }) => e.kurz && e.kurz.ich != null);
  if (spiele.length < 2) return null;
  const tore = new Map(), schwach = new Map();
  let frueh = 0, spaet = 0;
  for (const { e } of spiele) {
    const k = e.kurz, team = meinTeam(k), d = k.druck || [], mitte = d.length / 2;
    for (const g of k.tore || []) if (g.team !== team && k.spieler[g.schuetze]) tore.set(k.spieler[g.schuetze].name, (tore.get(k.spieler[g.schuetze].name) || 0) + 1);
    d.forEach((v, i) => { if (v < 0) { if (i < mitte) frueh -= v; else spaet -= v; } });
    const a = trainer(e);
    if (a && a.uebung) schwach.set(a.uebung, (schwach.get(a.uebung) || 0) + 1);
  }
  const oben = (m) => [...m.entries()].sort((a, b) => b[1] - a[1])[0];
  const t = oben(tore), u = oben(schwach);
  return { spiele: spiele.length, schuetze: t ? { name: t[0], tore: t[1] } : null, druck: frueh >= spaet ? 'frueh' : 'spaet', ergebnisse: reihen.slice(0, 3).map((s) => s.fx.siege || [0, 0]), uebung: u ? u[0] : 'saving' };
}

// Clean-up: entries older than the chosen number of seasons, and not protected by a rule.
const REGELN = { nach: 2, fav: true, finale: true, rivale: true, tdm: true };
const regelnVon = (r) => ({ ...REGELN, ...((r && r.regeln) || {}) });
function wegDamit(r, saison, rivalen = []) {
  const g = regelnVon(r);
  if (!r || !g.nach) return [];
  // A star marks the whole series, also games recorded after the click.
  const spiele = Object.entries(r.spiele || {}), serie = (key) => key.split('-')[0], sterne = new Set(spiele.filter(([, e]) => e.stern).map(([key]) => serie(key)));
  return spiele.filter(([key, e]) => !e.weg && e.saison != null && e.saison <= saison - g.nach
    && !(g.fav && sterne.has(serie(key))) && !(g.tdm && e.tdm)
    && !(g.finale && e.fx && /final/i.test(e.fx.stage || ''))
    && !(g.rivale && e.spiel && (e.spiel.zeilen || []).some((z) => !z.wir && rivalen.includes(z.id))));
}

module.exports = { REGELN, regelnVon, wegDamit, monatsTore, kandidat, verbindung, AUFGABE, erfuellt, REKORDE, rekorde, rekordTitel, scouting, note, buchstabe, ARTEN, artVon, serien, spielerWerte, trainer, form, veraenderung, rivale, rueckblick, schluessel };
