'use strict';
// What the training derives from its store (W-0023): the week, weekly goals, the win streak, badges and performance figures.
// Pure, without require, so the hub window can load it too. Entries are training-daten.js's match list, newest first.

const GLEICH = ['1v1', '2v2', '3v3'];
const gespielt = (d) => (d.spiele || []).filter((e) => !e.abgebrochen && Array.isArray(e.tore));
// Matches far off the player's level on purpose (weekly exam, earlier self) leave the rank alone, and with it streak, figures and curve.
const gewertet = (d) => gespielt(d).filter((e) => !e.ohneRang);
// A series counts by the games won (stored as sieg); entries from part 1 only have the goals of their single game.
const gewonnen = (e) => (e.sieg != null ? e.sieg : e.tore[0] > e.tore[1]);
const ich = (e) => (e.spieler || []).find((p) => p && p.me) || {};
// A series keeps the player's numbers of all its games (ich, partien); single games and part-1 entries have their one line.
const summe = (e) => e.ich || ich(e);
const partien = (e) => e.partien || 1;
const besteTore = (e) => (e.besteTore != null ? e.besteTore : zahl(ich(e).goals));
const meisteTore = (e) => (e.meisteTore != null ? e.meisteTore : e.tore[0] + e.tore[1]);
const zahl = (x) => (Number.isFinite(x) ? x : 0);

// Monday 00:00 of the week of jetzt, in local time.
function montag(jetzt) {
  const m = new Date(jetzt);
  m.setHours(0, 0, 0, 0);
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return m;
}
const dieseWoche = (d, jetzt) => { const ab = montag(jetzt).getTime(); return gespielt(d).filter((e) => Date.parse(e.zeit) >= ab); };
const woche = (d, jetzt) => { const w = dieseWoche(d, jetzt); return { spiele: w.length, siege: w.filter(gewonnen).length }; };

// Wins in a row, newest first, over abandoned matches.
function serie(d) {
  let n = 0;
  for (const e of gewertet(d)) { if (!gewonnen(e)) break; n++; }
  return n;
}

// ---- Training days (W-0029): d.tage = { '2026-12-24': { n, s, r: { '1v1': 11.4 }, p: { '1v1': 0.2 }, e } }, by local date. The match list ends
// after 100 matches, the days stay. n matches, s wins, r the estimate of each placed format that day, p the steps it moved, e finished sessions.
const zwei = (n) => String(n).padStart(2, '0');
const tag = (z) => `${z.getFullYear()}-${zwei(z.getMonth() + 1)}-${zwei(z.getDate())}`;
const datum = (t) => { const [j, m, x] = t.split('-').map(Number); return new Date(j, m - 1, x); };
const vor = (z, tage) => new Date(z.getFullYear(), z.getMonth(), z.getDate() - tage);

function tagDazu(tage, e) {
  const x = (tage[tag(new Date(e.zeit))] ||= { n: 0, s: 0 });
  x.n++;
  if (gewonnen(e)) x.s++;
  if ((!e.test || e.einstufung) && Number.isFinite(e.nachher)) x.r = { ...x.r, [e.format]: e.nachher };
  if (!e.test && Number.isFinite(e.nachher - e.vorher)) x.p = { ...x.p, [e.format]: ((x.p || {})[e.format] || 0) + e.nachher - e.vorher };
}

// Training days in a row up to today; a day without a match yet does not end the streak.
function tagesserie(d, jetzt) {
  const da = (z) => !!((d.tage || {})[tag(z)] || {}).n;
  let n = 0;
  for (let i = da(jetzt) ? 0 : 1; da(vor(jetzt, i)); i++) n++;
  return n;
}

// A month (0 to 11) for the calendar: every day, the sums, and the steps each format moved.
function monat(d, jahr, m) {
  const alle = d.tage || {}, tage = Array.from({ length: new Date(jahr, m + 1, 0).getDate() }, (_, i) => {
    const t = tag(new Date(jahr, m, i + 1)), x = alle[t] || {};
    return { tag: t, n: x.n || 0, s: x.s || 0, e: x.e || 0 };
  });
  const summe_ = (k) => tage.reduce((n, x) => n + x[k], 0), punkte = {};
  for (const x of tage) for (const [k, p] of Object.entries((alle[x.tag] || {}).p || {})) punkte[k] = (punkte[k] || 0) + p;
  return { tage, spiele: summe_('n'), siege: summe_('s'), trainiert: tage.filter((x) => x.n).length, einheiten: summe_('e'), punkte };
}

// The player's earlier self in a format: the estimate of the last day at least four weeks back, until there is one the oldest
// day from a week on. { ab } says when that will be, null: no placed day yet.
function frueher(d, k, jetzt) {
  const alle = d.tage || {}, mit = Object.keys(alle).filter((t) => alle[t].r && Number.isFinite(alle[t].r[k])).sort();
  if (!mit.length) return null;
  const t = mit.filter((x) => x <= tag(vor(jetzt, 28))).at(-1) || (mit[0] <= tag(vor(jetzt, 7)) ? mit[0] : null);
  return t ? { s: alle[t].r[k], tag: t, tage: Math.round((vor(jetzt, 0) - datum(t)) / 864e5) } : { ab: vor(datum(mit[0]), -7) };
}

// The pool of weekly goals. geht: whether it can be played at all; zaehlt: progress from this week's matches.
const offen = (d) => GLEICH.some((k) => !d.formate[k] || d.formate[k].tests > 0);
const ZIELE = [
  { k: 'einstufung', text: 'Finish a placement', ziel: 1, geht: (d, w) => offen(d) || w.some((e) => e.einstufung), zaehlt: (w) => w.filter((e) => e.einstufung).length },
  ...GLEICH.map((f) => ({ k: `siege:${f}`, text: 'Win {n} games in {format}', werte: { format: f }, ziel: 2, zaehlt: (w) => w.filter((e) => e.format === f && gewonnen(e)).length })),
  { k: 'zunull', text: 'Win without conceding a goal', ziel: 1, zaehlt: (w) => w.filter((e) => gewonnen(e) && e.tore[1] === 0).length },
  { k: 'hattrick', text: 'Score three goals in one game', ziel: 1, zaehlt: (w) => w.filter((e) => besteTore(e) >= 3).length },
  { k: 'serie', text: 'Win a Bo3 or Bo5', ziel: 1, zaehlt: (w) => w.filter((e) => e.bestOf >= 3 && gewonnen(e)).length },
  { k: 'spiele', text: 'Play {n} training matches', ziel: 5, zaehlt: (w) => w.length },
];

// Three goals per week, picked by the Monday's date from what can be played.
// ponytail: recomputed, not stored; a format reset mid-week can swap the placement goal in or out.
function wochenziele(d, jetzt) {
  const m = montag(jetzt), w = dieseWoche(d, jetzt);
  const tag = `${m.getFullYear()}-${m.getMonth() + 1}-${m.getDate()}`;
  let h = [...tag].reduce((x, c) => x + c.charCodeAt(0), 0);
  const frei = ZIELE.filter((z) => !z.geht || z.geht(d, w)), raus = [];
  while (raus.length < 3 && frei.length) {
    h = (Math.imul(h, 2654435761) + 1) >>> 0;
    raus.push(frei.splice(h % frei.length, 1)[0]);
  }
  return raus.map((z) => ({ k: z.k, text: z.text, werte: { n: z.ziel, ...z.werte }, ziel: z.ziel, stand: Math.min(z.ziel, z.zaehlt(w)) }));
}

// Sixteen badges, each earned by the state of the store; the last two wait for the uneven formats.
const ABZEICHEN = ['eingestuft', 'aufsteiger', 'zunull', 'hattrick', 'serie5', 'kapitaen', 'allrounder', 'torfest', 'knapp', 'hundert', 'pruefung', 'pokal', 'handicap', 'einheit', 'unterzahl', 'gegenalle'];
const formate = (d) => Object.values(d.formate || {});
const BEDINGUNG = {
  eingestuft: (d, g) => g.some((e) => e.einstufung),
  aufsteiger: (d) => formate(d).some((f) => f.aufstiege > 0),
  zunull: (d, g) => g.some((e) => gewonnen(e) && e.tore[1] === 0),
  hattrick: (d, g) => g.some((e) => besteTore(e) >= 3),
  serie5: (d) => serie(d) >= 5,
  kapitaen: (d) => formate(d).some((f) => f.tests === 0 && f.s >= 15),
  allrounder: (d) => GLEICH.every((k) => d.formate[k] && d.formate[k].tests === 0 && d.formate[k].spiele > 0),
  torfest: (d, g) => g.some((e) => meisteTore(e) >= 10),
  knapp: (d, g) => g.filter((e) => gewonnen(e) && e.tore[0] - e.tore[1] === 1).length >= 3,
  hundert: (d) => formate(d).reduce((n, f) => n + (f.spiele || 0), 0) >= 100,
  pruefung: (d, g) => g.some((e) => e.art === 'pruefung' && gewonnen(e)),
  pokal: (d) => (d.pokale || []).length > 0,
  handicap: (d, g) => g.some((e) => e.art === 'handicap' && e.tore[0] - e.tore[1] >= 2),
  einheit: (d) => Object.values(d.tage || {}).some((x) => x.e),
  unterzahl: (d, g) => g.some((e) => e.format === '1v2' && gewonnen(e)),
  gegenalle: (d, g) => g.some((e) => e.format === '1v3' && gewonnen(e)),
};
function abzeichenNeu(d) {
  const g = gespielt(d), da = d.abzeichen || {};
  return ABZEICHEN.filter((k) => !da[k] && BEDINGUNG[k](d, g));
}

// Six figures over the last 30 games of a format (or all), against the 30 before; per game values are the player's own.
// The win rate counts matches (a series once), the other figures are per game.
function werte(liste) {
  if (!liste.length) return null;
  const alle = (k) => liste.reduce((n, e) => n + zahl(summe(e)[k]), 0), spiele = liste.reduce((n, e) => n + partien(e), 0), schuesse = alle('shots');
  return {
    quote: liste.filter(gewonnen).length / liste.length, tore: alle('goals') / spiele, treffer: schuesse ? alle('goals') / schuesse : null,
    paraden: alle('saves') / spiele, vorlagen: alle('assists') / spiele, punkte: alle('score') / spiele,
  };
}
function leistung(d, tab) {
  const g = gewertet(d).filter((e) => tab === 'alle' || e.format === tab), jetzt = werte(g.slice(0, 30)), davor = werte(g.slice(30, 60));
  const trend = jetzt && davor ? Object.fromEntries(Object.keys(jetzt).map((k) => [k, jetzt[k] == null || davor[k] == null ? null : jetzt[k] - davor[k]])) : null;
  return { n: Math.min(30, g.length), ...(jetzt || { quote: null, tore: null, treffer: null, paraden: null, vorlagen: null, punkte: null }), trend };
}

// The estimate after each game of a format, oldest first, with promotions and wins marked.
const kurve = (d, k) => gewertet(d).filter((e) => e.format === k && Number.isFinite(e.nachher)).reverse()
  .map((e) => ({ s: e.nachher, auf: Math.floor(e.nachher) > Math.floor(e.vorher), sieg: gewonnen(e) }));

// ---- Play profile (W-0030): the player against the bots of the same games, which play at his level ----
// From a recording: the player's figures and the average of the bots. null if the player is not in it.
function spielwerte(kurz) {
  const ich = kurz.spieler[kurz.ich], bots = kurz.spieler.filter((s) => s !== ich);
  if (!ich || !bots.length) return null;
  const zeile = (f) => ({ vorn: f((s) => s.zonen[2]), ball: f((s) => s.beruehrungen), boost: f((s) => s.boostMin), luft: f((s) => s.luft) });
  return { ich: zeile((g) => g(ich)), bots: zeile((g) => Math.round((10 * bots.reduce((n, s) => n + g(s), 0)) / bots.length) / 10) };
}
// From the hub's result: sums over the games of a match. fuer and gegen are the goals of the team and against it.
function linienDazu(alt, { players, teamGoals, oppGoals }) {
  const ich_ = (players || []).find((p) => p && p.me);
  if (!ich_) return alt;
  const neu = alt ? { ich: { ...alt.ich }, bots: { ...alt.bots } } : {};
  for (const p of players) {
    if (!p) continue;
    const bei = p.team === ich_.team, x = { tore: zahl(p.goals), schuesse: zahl(p.shots), paraden: zahl(p.saves), vorlagen: zahl(p.assists), fuer: zahl(bei ? teamGoals : oppGoals), gegen: zahl(bei ? oppGoals : teamGoals) };
    const z = (neu[p.me ? 'ich' : 'bots'] ||= {});
    for (const k of Object.keys(x)) z[k] = (z[k] || 0) + x[k];
  }
  return neu;
}

const PROFIL_AB = 5, PROFIL_SPIELE = 20;
// Six axes from 0 to 100 over the last 20 recorded games: 50 is as good as the bots, 100 twice as good or more.
function profil(d, tab) {
  const l = [], beide = (x) => x && x.ich && x.bots;
  let n = 0;
  for (const e of gewertet(d)) {
    if ((tab !== 'alle' && e.format !== tab) || !e.werte || !beide(e.linien) || !Object.values(e.werte).every(beide)) continue;
    l.push(e);
    n += Object.keys(e.werte).length;
    if (n >= PROFIL_SPIELE) break;
  }
  if (n < PROFIL_AB) return { n, ab: PROFIL_AB };
  const achse = (f) => {
    const [a, b] = ['ich', 'bots'].map(f);
    if (a == null || b == null || (!a && !b)) return 50;
    return b ? Math.round(Math.min(100, (50 * a) / b)) : 100;
  };
  const aufnahme = (k) => achse((wer) => l.reduce((s, e) => s + Object.values(e.werte).reduce((x, w) => x + zahl(w[wer][k]), 0), 0));
  const quote = (liste, oben, unten) => achse((wer) => {
    const s = (k) => liste.reduce((x, e) => x + zahl(e.linien[wer][k]), 0), u = unten.reduce((x, k) => x + s(k), 0);
    return u ? s(oben) / u : null;
  });
  // A duel has no assists: there the ball counts instead.
  const team = l.filter((e) => e.format !== '1v1');
  const achsen = { angriff: aufnahme('vorn'), abschluss: quote(l, 'tore', ['schuesse']), abwehr: quote(l, 'paraden', ['paraden', 'gegen']),
    ...(team.length ? { team: quote(team, 'vorlagen', ['fuer']) } : { ball: aufnahme('ball') }), boost: aufnahme('boost'), luft: aufnahme('luft') };
  const namen = Object.keys(achsen).sort((a, b) => achsen[b] - achsen[a]);
  return { n, achsen, stark: namen[0], schwach: namen.at(-1) };
}

module.exports = { GLEICH, gespielt, gewertet, gewonnen, summe, partien, montag, woche, serie, tag, datum, tagDazu, tagesserie, monat, frueher, ZIELE, wochenziele, ABZEICHEN, abzeichenNeu, leistung, kurve, spielwerte, linienDazu, profil };
