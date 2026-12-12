'use strict';
// Fragt GitHub nach neuen Releases und zeigt die Meldung im Hub. Herunterladen und Austauschen übernimmt die EXE.

const ADRESSE = 'https://api.github.com/repos/MecryTv/RL-Hub-Ultimate/releases/latest';
const ANHANG = 'RL-Hub-Ultimate-Setup.exe';
const STUNDE = 60 * 60 * 1000;

const zerlegen = (v) => {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([\w.]+))?$/.exec(String(v));
  return m && { zahlen: m.slice(1, 4).map(Number), vorab: m[4] ? m[4].split('.') : null };
};

function neuer(a, als) {
  const [x, y] = [zerlegen(a), zerlegen(als)];
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) if (x.zahlen[i] !== y.zahlen[i]) return x.zahlen[i] > y.zahlen[i];
  if (!x.vorab || !y.vorab) return !x.vorab && !!y.vorab;
  return x.vorab.join('.').localeCompare(y.vorab.join('.'), 'en', { numeric: true }) > 0;
}

function punkteAus(text) {
  return String(text || '').split(/\r?\n/).filter((z) => /^[-*] /.test(z)).slice(0, 3)
    .map((z) => z.slice(2).replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`_]/g, '').trim());
}

async function neuestes(holen, jetzige) {
  const r = await holen(ADRESSE, { headers: { Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(`GitHub antwortet mit ${r.status}`);
  const json = await r.json();
  const version = String(json.tag_name || '').replace(/^v/, '');
  const pruefbar = (json.assets || []).some((a) => a.name === ANHANG && /^sha256:/.test(a.digest || ''));
  return pruefbar && neuer(version, jetzige) ? { version, punkte: punkteAus(json.body) } : null;
}

// zeigen liefert 'jetzt', 'spaeter' oder null, wenn das Fenster nicht antworten konnte.
function aktivieren({ version, holen, zeigen, starten, beenden, log, planen = (f) => { setTimeout(f, 10000).unref(); setInterval(f, STUNDE).unref(); } }) {
  let erledigt = false;
  async function pruefen() {
    if (erledigt) return;
    try {
      const neu = await neuestes(holen, version);
      if (!neu || erledigt) return;
      const wahl = await zeigen({ version: neu.version, bisher: version, punkte: neu.punkte });
      if (!wahl) return;
      erledigt = true;
      if (wahl !== 'jetzt') return;
      log(`Update auf ${neu.version}`);
      await starten();
      beenden();
    } catch (e) { log(`Update-Prüfung: ${e.message}`); }
  }
  planen(pruefen);
  return pruefen;
}

module.exports = { aktivieren, neuestes, neuer, punkteAus };
