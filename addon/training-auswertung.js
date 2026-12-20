'use strict';
// What the training derives from its store (W-0023): the week, weekly goals, the win streak, badges and performance figures.
// Pure, without require, so the hub window can load it too. Entries are training-daten.js's match list, newest first.

const GLEICH = ['1v1', '2v2', '3v3'];
const gespielt = (d) => (d.spiele || []).filter((e) => !e.abgebrochen && Array.isArray(e.tore));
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
  for (const e of gespielt(d)) { if (!gewonnen(e)) break; n++; }
  return n;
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

// Twelve badges, each earned by the state of the store; the last two wait for the uneven formats.
const ABZEICHEN = ['eingestuft', 'aufsteiger', 'zunull', 'hattrick', 'serie5', 'kapitaen', 'allrounder', 'torfest', 'knapp', 'hundert', 'unterzahl', 'gegenalle'];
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
  const g = gespielt(d).filter((e) => tab === 'alle' || e.format === tab), jetzt = werte(g.slice(0, 30)), davor = werte(g.slice(30, 60));
  const trend = jetzt && davor ? Object.fromEntries(Object.keys(jetzt).map((k) => [k, jetzt[k] == null || davor[k] == null ? null : jetzt[k] - davor[k]])) : null;
  return { n: Math.min(30, g.length), ...(jetzt || { quote: null, tore: null, treffer: null, paraden: null, vorlagen: null, punkte: null }), trend };
}

// The estimate after each game of a format, oldest first, with promotions and wins marked.
const kurve = (d, k) => gespielt(d).filter((e) => e.format === k && Number.isFinite(e.nachher)).reverse()
  .map((e) => ({ s: e.nachher, auf: Math.floor(e.nachher) > Math.floor(e.vorher), sieg: gewonnen(e) }));

module.exports = { GLEICH, gespielt, gewonnen, summe, partien, montag, woche, serie, ZIELE, wochenziele, ABZEICHEN, abzeichenNeu, leistung, kurve };
