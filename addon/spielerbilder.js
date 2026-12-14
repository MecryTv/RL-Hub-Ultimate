'use strict';
// Player cards as files for the score board and the match card in the game. Photos and logos come from the hub and go into the file, nothing is stored in our folder.
const path = require('path');
const { createHash } = require('crypto');
const { spielerkarte } = require('./spielerkarte.js');

const TYP = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml' };
const schluessel = (x) => String(x).toLowerCase().replace(/[^a-z0-9]+/g, ''); // like the hub does it for its photos
const TAG = 864e5;

// fotos: the hub's folder with the photos of the players, ziel: where the finished cards go.
function erstelle({ fs, fotos, ziel, engine }) {
  let liste = null;
  function foto(p) {
    if (!liste) {
      let fokus = {};
      try { fokus = JSON.parse(fs.readFileSync(path.join(fotos, 'focus.json'), 'utf8')); } catch { /* then the middle */ }
      liste = fs.readdirSync(fotos).filter((f) => TYP[path.extname(f).toLowerCase()]).map((datei) => ({ datei, s: schluessel(path.parse(datei).name), x: (fokus[datei] || {}).x ?? 50, y: (fokus[datei] || {}).y ?? 34 }));
    }
    const s = typeof engine.photoFor === 'function' ? engine.photoFor(p) : schluessel(p.name);
    return (s && (liste.find((f) => f.s === s) || (s.length > 2 && liste.find((f) => f.s.includes(s))))) || null;
  }
  const daten = (datei) => `data:${TYP[path.extname(datei).toLowerCase()] || 'image/png'};base64,${fs.readFileSync(datei).toString('base64')}`;

  function person(state, id) {
    const p = (state.players || []).find((x) => x.id === id) || { name: '?' }, eigenes = id === state.userPlayerId && (state.profile || {}).avatar;
    if (eigenes) return { name: p.name, foto: eigenes };
    const f = foto(p);
    return f ? { name: p.name, foto: daten(path.join(fotos, f.datei)), x: f.x, y: f.y } : { name: p.name };
  }
  // logo: { pfad(logo), dunkel(logo), teil(logo) } from the hub's question for the score board. Gives back the two files for one side of a match.
  function karten(state, fx, clubId, farbe, logo) {
    const ids = fx.lineups[clubId], teams = [...new Set(ids.map((id) => ((state.players || []).find((p) => p.id === id) || {}).teamId))].map((id) => (state.teams || []).find((c) => c.id === id)).filter(Boolean);
    const clubs = teams.map((c) => { const pfad = c.logo && logo.pfad(c.logo); return { name: c.name, kurz: c.abbrev, logo: pfad && fs.existsSync(pfad) ? daten(pfad) : null, dunkel: !!pfad && logo.dunkel(c.logo), teil: logo.teil(c.logo) }; });
    const inhalt = { leute: ids.map((id) => person(state, id)), clubs, farbe };
    return Object.fromEntries(['gross', 'tafel'].map((art) => {
      const svg = spielerkarte(inhalt, art), datei = path.join(ziel, `${createHash('sha1').update(svg).digest('hex')}.svg`);
      if (!fs.existsSync(datei)) { fs.mkdirSync(ziel, { recursive: true }); fs.writeFileSync(datei, svg); }
      return [art, datei];
    }));
  }
  // Cards from earlier days are not needed any more.
  function aufraeumen(jetzt = Date.now()) {
    let dateien = [];
    try { dateien = fs.readdirSync(ziel); } catch { return; }
    for (const f of dateien) try { const datei = path.join(ziel, f); if (f.endsWith('.svg') && jetzt - fs.statSync(datei).mtimeMs > TAG) fs.unlinkSync(datei); } catch { /* next time */ }
  }
  return { karten, aufraeumen };
}

module.exports = { erstelle };
