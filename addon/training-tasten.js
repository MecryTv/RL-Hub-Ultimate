'use strict';
// Free keys in training matches (W-0023). The hub's career plugin binds its buttons (tactics, kickoff calls, team talk) to
// the D-pad and the keys 1 to 4 in BakkesMod's binds.cfg, and during a match those keys carry only its buttons. Before a
// training match is armed, the add-on binds them without the career's commands; afterwards it binds them back.

const ZEILE = /^\s*bind\s+(\S+)\s+"([^"]*)"\s*$/i;
const KARRIERE = /^\s*rlcareer_/i;

// The keys whose binding holds a career command: { taste, vorher, ohne }.
function freigeben(text) {
  const paare = [];
  for (const z of String(text || '').split(/\r?\n/)) {
    const m = ZEILE.exec(z);
    if (!m || !m[2].split(';').some((t) => KARRIERE.test(t))) continue;
    paare.push({ taste: m[1], vorher: m[2], ohne: m[2].split(';').map((t) => t.trim()).filter((t) => t && !KARRIERE.test(t)).join('; ') });
  }
  return paare;
}

const befehl = (taste, was) => `bind ${taste} "${was}"`;

// binds.cfg with the saved bindings back, where a key still has its freed one; null if there is nothing to put back.
function reparieren(text, paare) {
  let geaendert = false;
  const zeilen = String(text).split(/\r?\n/).map((z) => {
    const m = ZEILE.exec(z), p = m && paare.find((x) => x.taste.toLowerCase() === m[1].toLowerCase());
    if (!p || m[2] !== p.ohne) return z;
    geaendert = true;
    return befehl(p.taste, p.vorher);
  });
  return geaendert ? zeilen.join('\n') : null;
}

module.exports = { freigeben, befehl, reparieren };
