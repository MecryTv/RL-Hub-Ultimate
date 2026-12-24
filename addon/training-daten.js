'use strict';
// The training's own store (W-0023): <userData>/rl-hub-ultimate/training.json. The career save is never touched.
const W = require('./training-werte.js');
const A = require('./training-auswertung.js');
const M = require('./training-mehr.js')(A);

const LEER = () => ({ v: 1, rl: {}, formate: {}, spiele: [] });
const MAX_SPIELE = 100, MAX_AUFNAHMEN = 20;
const objekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
// The parts that came after the first version. One of the wrong shape is dropped, the rest of the store stays.
const TEILE = { tage: objekt, zuletzt: (x) => objekt(x) && ['mates', 'gegner'].every((s) => Array.isArray(x[s])), abzeichen: objekt, pokale: Array.isArray, cup: (x) => objekt(x) && Array.isArray(x.runden) && x.runden.every(Array.isArray), einheit: (x) => objekt(x) && Array.isArray(x.spiele) };

function erstelle({ fs, path, datei, jetzt = () => new Date(), zufall = Math.random }) {
  function laden() {
    let text;
    // Only a missing file means a fresh start. A file that cannot be read right now (antivirus, EBUSY) must not be
    // taken for one, or the next save would overwrite the real progress.
    try { text = fs.readFileSync(datei, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return LEER(); throw e; }
    try {
      const d = JSON.parse(text);
      if (d && d.v === 1 && objekt(d.formate) && Array.isArray(d.spiele) && (d.rl == null || objekt(d.rl))) return markieren({ ...d, rl: d.rl || {} });
    } catch { /* broken, kept below */ }
    // Broken or empty: keep it beside, so nothing is lost, and start fresh. An earlier broken file stays too.
    const neben = fs.existsSync(`${datei}.kaputt`) ? `${datei}.kaputt-${jetzt().getTime()}` : `${datei}.kaputt`;
    try { fs.renameSync(datei, neben); } catch { /* nothing to keep */ }
    return LEER();
  }

  // Stores from part 1 have no placement mark: the newest test match of a placed format is the one that placed it.
  // Stores up to 0.7 have no training days: the matches still listed give them.
  function markieren(d) {
    for (const [k, passt] of Object.entries(TEILE)) if (k in d && !passt(d[k])) delete d[k];
    for (const [k, f] of Object.entries(d.formate)) {
      if (!f || f.tests !== 0 || !(f.testErg || []).length || d.spiele.some((e) => e.format === k && e.einstufung)) continue;
      const e = d.spiele.find((x) => x.format === k && x.test && !x.abgebrochen);
      if (e) e.einstufung = true;
    }
    if (!d.tage && A.gespielt(d).length) { d.tage = {}; for (const e of A.gespielt(d).reverse()) A.tagDazu(d.tage, e); }
    return d;
  }

  function speichern(d) {
    fs.mkdirSync(path.dirname(datei), { recursive: true });
    fs.writeFileSync(`${datei}.neu`, JSON.stringify(d));
    fs.renameSync(`${datei}.neu`, datei);
  }

  const neu = (start) => ({ ...start, spiele: 0, siege: 0, letzte: [], best: start.s, startS: start.s, aufstiege: 0 });

  // The real RL ranks for 1v1, 2v2 and 3v3; null means "I don't know". Formats already played keep their estimate.
  function einrichten(d, rl) {
    d.rl = { ...d.rl, ...rl };
    for (const [k, wert] of Object.entries(rl)) if (!(d.formate[k] && d.formate[k].spiele)) d.formate[k] = neu(W.start(k, wert || {}));
  }

  function format(d, k) {
    if (d.formate[k]) return d.formate[k];
    const f = W.formatVon(k);
    d.formate[k] = neu(f.wir === f.sie ? W.start(k, d.rl[k] || {}) : W.start(k, { basis: format(d, f.basis) }));
    return d.formate[k];
  }

  const eintragen = (d, eintrag) => { d.spiele = [eintrag, ...d.spiele].slice(0, MAX_SPIELE); };

  // sieg: whether the player won the series (by games); without it, the goals of a single game decide.
  // art: the kind of match (training-mehr.js), ohneRang: the format stays as it is, gegner: a team of its own
  // (cup), siege: games won and lost in the series.
  function buchen(d, { format: k, b, tore, sieg = tore[0] > tore[1], bestOf = 1, spieler, key, fx, serie, art, ohneRang, gegner, siege }) {
    const f = format(d, k);
    const { auf, ab, ...n } = ohneRang ? f : W.lernen(f, { b, sieg, tordiff: tore[0] - tore[1] });
    const einstufung = f.tests > 0 && n.tests === 0, zeit = jetzt().toISOString();
    if (!ohneRang) d.formate[k] = { ...n, spiele: f.spiele + 1, siege: f.siege + (sieg ? 1 : 0), letzte: [sieg, ...f.letzte].slice(0, 5), best: Math.max(f.best, n.s), aufstiege: f.aufstiege + (auf ? 1 : 0) };
    const e = { zeit, format: k, tore, sieg, bestOf, b, vorher: f.s, nachher: n.s, test: f.tests > 0, einstufung, spieler, key, ...(art && { art }), ...(ohneRang && { ohneRang }), ...(gegner && { gegner }), ...(fx != null && { fx }), ...(serie && serie.ich && serie) };
    eintragen(d, e);
    A.tagDazu(d.tage ||= {}, e);
    M.nachMatch(d, e, { partien: siege, zufall });
    const neu = A.abzeichenNeu(d);
    if (neu.length) d.abzeichen = { ...d.abzeichen, ...Object.fromEntries(neu.map((a) => [a, zeit])) };
    return { vorher: f.s, nachher: n.s, auf, ab, einstufung, neu };
  }

  // Starts an even format again from its real rank, with test matches; its matches stay in the list.
  function zuruecksetzen(d, k) {
    const f = W.formatVon(k);
    if (!f || f.wir !== f.sie) return false;
    d.formate[k] = neu(W.start(k, d.rl[k] || {}));
    for (const teil of ['cup', 'einheit']) if (d[teil] && d[teil].format === k) delete d[teil];
    for (const x of Object.values(d.tage || {})) if (x && x.r) delete x.r[k]; // the earlier self starts again too
    return true;
  }

  // No result arrived (quit, crash): listed, but the estimate stays.
  const abgebrochen = (d, { format: k, key }) => eintragen(d, { zeit: jetzt().toISOString(), format: k, abgebrochen: true, key });

  // Recordings of matches older than the last 20 are deleted; their evaluation stays in the list.
  const alteAufnahmen = (d) => d.spiele.slice(MAX_AUFNAHMEN).map((e) => e.key).filter(Boolean);

  return { laden, speichern, einrichten, format, buchen, zuruecksetzen, abgebrochen, alteAufnahmen };
}

module.exports = { erstelle };
