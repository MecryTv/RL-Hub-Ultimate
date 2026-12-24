'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { fensterTeile } = require('../addon/main.js');

const addon = path.join(__dirname, '..', 'addon');
const worte = JSON.parse(fs.readFileSync(path.join(addon, 'sprachen.json'), 'utf8'));
const platzhalter = (s) => (s.match(/\{\w+\}/g) || []).sort().join();

test('every text exists in all five translations, with the same placeholders', () => {
  for (const [englisch, texte] of Object.entries(worte)) {
    assert.deepEqual(Object.keys(texte).sort(), ['ar', 'de', 'es', 'fr', 'pt'], englisch);
    for (const [code, text] of Object.entries(texte)) assert.equal(platzhalter(text), platzhalter(englisch), `${code}: ${englisch}`);
  }
});

test('no text is in there twice, the later one would win without a word', () => {
  const zeilen = [...fs.readFileSync(path.join(addon, 'sprachen.json'), 'utf8').matchAll(/^ {2}"(?:[^"\\]|\\.)*":/gm)];
  assert.equal(zeilen.length, Object.keys(worte).length);
});

test('no translated text is left over', () => {
  const code = fs.readdirSync(addon).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(addon, f), 'utf8')).join('\n');
  for (const englisch of Object.keys(worte)) assert.ok(code.includes(`'${englisch}'`), englisch);
});

test('the scripts for the hub window are valid, even with special characters in the data', () => {
  const { css, skripte } = fensterTeile(addon, { marke: '+ "Ultimate" </script>' });
  assert.ok(css.includes('.rlhu-marke') && css.includes('.rlhu-profil'));
  for (const s of skripte) assert.doesNotThrow(() => new Function(`${s};0`));
  assert.deepEqual(fensterTeile(addon, {}, false).skripte.length, skripte.length - 7, 'without their part in the main process there is no Ultimate tab and no wiki, there are no partners, no channel, no replays and no press conference');
});

test('every text of the Ultimate tab is translated, by us or by the hub', () => {
  // These are in the hub's own dictionary. The main process has no access to it.
  const vomHub = new Set(['Today', 'Opponent', 'Best of {n}', '{n} followers', 'Wins', 'Goals', 'Matches', 'Rating', 'Followers', 'Waiting', 'Kickoffs', 'Europe', 'North America', 'South America', 'Sponsors', 'Agency', 'Nothing scheduled', 'Continue']);
  const { TEXT } = require('../addon/regeln.js');
  const lies = (datei) => fs.readFileSync(path.join(addon, datei), 'utf8');
  const texte = (code) => [...code.matchAll(/(?<![\w.])(?:t|nein|satz)\((?:[^()]*?\? )?'((?:[^'\\]|\\.)+)'(?: : '((?:[^'\\]|\\.)+)')?/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean);
  const main = [...texte(lies('ultimate.js')), ...texte(lies('replays.js'))], fenster = texte(lies('ultimate-fenster.js'));
  assert.ok(main.length > 15 && fenster.length > 80, `${main.length} ${fenster.length}`);
  for (const text of [...main, ...Object.values(TEXT.grund), ...Object.values(TEXT.weg)]) assert.ok(worte[text], text);
  for (const text of fenster) assert.ok(worte[text] || vomHub.has(text), text);
  // Replays: drill names, stages and a few words come from the hub's dictionary.
  const hubReplays = new Set(['Aerial rings', 'Saving', 'Shooting', 'Dribbling', 'Parkour', 'Close', 'Games', 'Next', 'Back', 'Quarter-final', 'Semi-final', 'Rating', 'Rating {n}', 'Shots', 'Wins', 'Replays', 'Goals', 'Assists', 'Saves', 'Accuracy', 'Best of {n}', 'Game {n}', 'None yet', 'All', 'Final', 'Group stage', 'Upper bracket', 'Lower bracket', 'Season {n}']);
  const replays = [...texte(lies('replays-fenster.js')), ...[...lies('replays-fenster.js').matchAll(/(?:ART|FILTER|STUFE|UEBUNG|UNTER|SZENE|REKORD|OFFEN) = (\{.*?\}|\[.*?\]);/g)].flatMap((m) => [...m[1].matchAll(/'([A-Z][^']+)'/g)].map((x) => x[1])), ...[...lies('replays-werte.js').matchAll(/text: (?:[^?]+\? )?'([^']+)'(?: : '([^']+)')?/g)].flatMap((m) => [m[1], m[2]]).filter(Boolean)];
  assert.ok(replays.length > 80, String(replays.length));
  for (const text of replays) assert.ok(worte[text] || hubReplays.has(text), `replays: ${text}`);
  // Press conference: every question and answer, and the texts of its window.
  const PK = require('../addon/presse.js')(require('../addon/regeln.js'));
  const presse = [...Object.values(PK.FRAGEN).flatMap((liste) => liste.flatMap(([frage, antworten]) => [frage, ...antworten])), ...texte(lies('presse-fenster.js')), ...[...lies('presse-fenster.js').matchAll(/(?:ANLASS|ART) = (\{.*?\});/g)].flatMap((m) => [...m[1].matchAll(/'([A-Za-z][^']+)'/g)].map((x) => x[1])).filter((x) => !['sieg', 'niederlage', 'rivale_sieg', 'rivale_niederlage', 'bescheiden', 'selbst', 'frech'].includes(x))];
  assert.ok(presse.length > 45, String(presse.length));
  for (const text of presse) assert.ok(worte[text] || vomHub.has(text), `presse: ${text}`);
  // Homework, records, scouting and the duo from the recordings (W-0018 to W-0022): every sentence of the module, and the goals of the homework.
  const ablauf = [...Object.values(require('../addon/replays-werte.js').AUFGABE), ...[...lies('replays-ablauf.js').matchAll(/'((?:[A-Z{])[^']* [^']*)'/g)].map((m) => m[1])];
  assert.ok(ablauf.length > 35, String(ablauf.length));
  for (const text of ablauf) assert.ok(worte[text], `replays-ablauf: ${text}`);
  // Training (W-0023): the window's texts and the names of the training ranks.
  const training = [...texte(lies('training-fenster.js')), ...texte(lies('training-seiten.js')), ...texte(lies('training-mehr-seiten.js')), ...[...lies('training-mehr.js').matchAll(/text: '([^']+)'/g)].map((m) => m[1]), ...require('../addon/training-werte.js').RAENGE.map((r) => r.name)];
  assert.ok(training.length > 15, String(training.length));
  for (const text of training) assert.ok(worte[text] || vomHub.has(text), `training: ${text}`);
  // Mans and league: what stands in lists is translated where it is shown.
  for (const datei of ['mans-ablauf.js', 'mans-fenster.js', 'liga-ablauf.js', 'liga-fenster.js']) {
    const code = lies(datei), aus = [...texte(code), ...[...code.matchAll(/(?:MODUS|ANSICHT|TITEL) = (\{.*?\});/g)].flatMap((m) => [...m[1].matchAll(/'([A-Z][^']+)'/g)].map((x) => x[1]))];
    assert.ok(aus.length > 2, datei);
    for (const text of aus) assert.ok(worte[text] || vomHub.has(text), `${datei}: ${text}`);
  }
  for (const text of require('../addon/liga.js')(require('../addon/regeln.js')).RUNDEN) assert.ok(worte[text], text);
  // Partners: texts are also stored as keys and translated when they are shown.
  const { MARKEN, VORTEIL } = require('../addon/marken.js');
  const gemerkt = [...lies('partner-ablauf.js').matchAll(/'((?:[A-Z]|\{[a-z]+\} )[^'\n]*\.)'/g)].map((m) => m[1]);
  const sponsoren = ['sponsoren.js', 'sponsoren-ablauf.js', 'sponsoren-fenster.js'].flatMap((datei) => [...lies(datei).matchAll(/(?<=\bt\()'([^'\n]+)'|'((?:[A-Z][a-zA-Z]|\{[a-z]+\}[ ,:]|[a-z]+ \{|we have )[^'\n]*)'/g)].map((m) => m[1] || m[2])).filter((x) => !['Enter', 'Escape', 'UTC', 'RLCS'].includes(x) && !x.startsWith('[RL'));
  assert.ok(sponsoren.length > 180, String(sponsoren.length));
  const partner = [...texte(lies('partner-ablauf.js')), ...sponsoren, ...gemerkt, ...Object.values(MARKEN).flatMap((m) => [m.br, m.brief]), ...Object.values(VORTEIL).flat()].filter(Boolean);
  assert.ok(gemerkt.length > 15 && partner.length > 200, `${gemerkt.length} ${partner.length}`);
  for (const text of partner) assert.ok(worte[text] || vomHub.has(text), text);
  // The wiki. Its labels in lists are checked on the pages, in wiki-fenster.test.js.
  const wiki = texte(lies('wiki-fenster.js'));
  assert.ok(wiki.length > 40, String(wiki.length));
  for (const text of wiki) assert.ok(worte[text], text);
});

// ---- Video channel and staff ----
const { LEUTE, POSTS, KOMMENTARE } = require('../addon/leute.js');
// Everything that looks like a text: titles, jobs and the last event are stored as keys.
const saetze = (code) => [...code.matchAll(/(?<=\bt\()'([^'\n]+)'|'((?:[A-Z][a-zA-Z]|\{[a-z]+\}[ ,:]|[a-z]+ \{)[^'\n]*)'/g)].map((m) => m[1] || m[2]).filter((x) => !['Enter', 'Escape', 'UTC'].includes(x));
const desKanals = [
  ...['kanal.js', 'kanal-ablauf.js', 'kanal-fenster.js'].flatMap((datei) => saetze(fs.readFileSync(path.join(addon, datei), 'utf8'))),
  ...Object.values(LEUTE).flat().map((p) => p.t), ...Object.values(POSTS).flat(), ...Object.values(KOMMENTARE).flat(),
];

test('every text of the video channel and the staff is translated', () => {
  const vomHub = new Set(['Agency', 'Posts', 'Followers', 'Views', 'Best of {n}', 'Group stage', 'Upper bracket', 'Lower bracket', 'Quarter-final', 'Semi-final', 'Final']);
  assert.ok(desKanals.length > 170, String(desKanals.length));
  for (const text of desKanals) assert.ok(worte[text] || vomHub.has(text), text);
  assert.ok(Object.values(KOMMENTARE).every((liste) => liste.length >= 8));
});

test('no text of the channel contains Y as a name or YouTube', () => {
  for (const englisch of desKanals) {
    for (const [code, text] of Object.entries({ en: englisch, ...worte[englisch] })) {
      assert.doesNotMatch(text, /youtube/i);
      // In Spanish it is also a word ("and"), as a capital letter only at the beginning of a sentence.
      assert.doesNotMatch(text, code === 'es' ? /[\p{Ll},] Y(?!\p{L})/u : /(?<!\p{L})Y(?!\p{L})/u, `${code}: ${text}`);
    }
  }
});

test('Arabic: a plus stays in front of its number', () => {
  for (const [k, v] of Object.entries(worte)) if (/[\u0600-\u06ff]/.test(v.ar)) assert.doesNotMatch(v.ar, /(?<!\u2066)\+(\{|\d)/, k);
});
