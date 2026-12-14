'use strict';
// The tab "Ultimate" in a small stand-in for the hub's page, with the real ultimate.js behind it.
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { fensterTeile } = require('../addon/main.js');
const { start, ohnePartner } = require('./umgebung.js');
const { El, pause } = require('./dom.js');

// offen: the tab the hub shows first. With neu nobody has opened anything of ours in this career yet.
async function reiter({ sprache = 'en', ruhig = true, aenderung, offen = 'ultimate', neu = false } = {}) {
  const x = start(aenderung);
  x.rufe.sprache = sprache;
  if (!neu) { assert.deepEqual(x.tu({ art: 'start' }), { ok: true }); ohnePartner(x); }
  const fehler = [], meldungen = [], aktionen = [], wurzel = Object.assign(new El('div'), { clientWidth: 1868, clientHeight: 800 }), nav = new El('div'), body = new El('body');
  const daten = () => ({ ok: true, version: '0.2.0', saveId: 'a', career: structuredClone(x.s) });
  const alleVon = (wahl) => wurzel.alle().slice(1).filter((e) => (wahl === 'button,select' ? ['button', 'select'].includes(e.tag) : e.passt(wahl)));
  wurzel.querySelectorAll = alleVon;
  const simuliere = (id) => { const fx = x.s.fixtures.find((f) => f.id === id); x.engine.simulateFixture(x.s, fx, x.rand); };
  const w = {
    Intl, setTimeout, clearTimeout, console: { error: (...a) => fehler.push(a.map((e) => e.stack || e).join(' ')) }, S: daten(), tab: offen, previewSide: 'mine', addEventListener() {}, localStorage: { getItem: () => null, setItem() {} },
    ...Object.fromEntries(['topbarHtml', 'previewPitchHtml', 'squadStartingIds', 'nextMatchCardHtml', 'matchPreviewHtml', 'nextUserFixture', 'previewFixture', 'tabInnerHtml', 'render'].map((name) => [name, () => ''])),
    // Like in the hub: every list asks sideOf first and then teamById.
    sideOf: () => w.S.career.userTeamId, teamById: (id) => w.S.career.teams.find((t) => t.id === id), mySideTeam: (fx) => w.teamById(w.sideOf(fx)), simResult: (fx) => ({ id: fx.id, oppId: fx.awayId }),
    crest: (team, groesse) => `<div class="crest ${groesse || ''}">${team.logo}</div>`, crestIsDark: () => false,
    // The calendar: which clubs I meet on which day
    ...Object.fromEntries(['calBigGridHtml', 'calendarCardHtml'].map((name) => [name, () => w.S.career.fixtures.filter((f) => [f.homeId, f.awayId].includes(w.S.career.userTeamId)).map((f) => `${f.date}:${f.homeId === w.S.career.userTeamId ? f.awayId : f.homeId}:${!!f.played}`).sort().join()])),
    dayMarksHtml: () => 'MARKS', dayPanelHtml: () => `<div class="cb-when">${w.nichts ? 'Nothing scheduled' : 'HUB'}</div>`,
    advanceCardHtml: () => `ADV ${w.S.career.fixtures.map((f) => `${f.date}:${f.awayId}:${!!f.played}`).sort().join()} ${Array.from({ length: 5 }, (_, i) => `<div class="adv-num">${Number(new Date(Date.parse(w.S.career.currentDate) + i * 864e5).toISOString().slice(8, 10))}</div>`).join('')}`,
    compOf: () => ({ name: 'Hub' }), isPlayerMode: () => true, showToast: (text) => meldungen.push(text), logoSrc: String, photoOf: () => null, matchMedia: () => ({ matches: ruhig }),
    I18N: { getLanguage: () => sprache, localeOf: (l) => l, tl: (text, n) => text.replace(/\{(\w+)\}/g, (_, k) => (n || {})[k]), ordinal: String, dir: () => (sprache === 'ar' ? 'rtl' : 'ltr') },
    hub: {
      setDayNote: async ({ text }) => { aktionen.push(JSON.parse(text)); const r = x.tu(JSON.parse(text)); return r.ok ? daten() : r; },
      simMyMatch: async (id, wie) => { assert.deepEqual({ ...wie }, { chain: false }); simuliere(id); return daten(); }, playMatch: async (id) => { x.s.pendingMatch = id; }, getState: async () => daten(),
    },
    DOMParser: class { parseFromString() { return { documentElement: new El('svg') }; } },
    document: { body, get activeElement() { return El.fokus; }, createElement: (tag) => new El(tag), querySelector: (wahl) => (wahl === '.rlhu-u-ult' ? wurzel : wahl.startsWith('.topbar') ? nav : null) },
  };
  w.window = w;
  El.fokus = null;
  vm.createContext(w);
  const { skripte } = fensterTeile(path.join(__dirname, '..', 'addon'), {});
  for (const teil of ['__rlhuPartie', '__rlhuUltimate']) vm.runInContext(skripte.find((s) => s.includes(teil)), w);
  await pause();
  // Everything a screen reader would have read out, in order
  const ansage = body.kinder.find((k) => k.attr.role === 'status'), gehoert = [];
  let gesagt = '';
  Object.defineProperty(ansage, 'textContent', { get: () => gesagt, set: (text) => { gesagt = text; if (text) gehoert.push(text); } });
  const knopf = (text) => { const k = alleVon('button,select').find((e) => e.dataset.f === text || e.textContent.includes(text)); assert.ok(k, `button ${text} in ${wurzel.textContent.slice(0, 600)}`); return k; };
  return {
    ...x, w, fehler, meldungen, aktionen, wurzel, knopf, alleVon, gehoert, ansage: () => gesagt, text: () => wurzel.textContent, hat: (rolle) => alleVon(`[data-f="${rolle}"]`).length > 0,
    klick: async (text) => { const k = knopf(text); El.fokus = k; k.klick(); await pause(); },
    neu: async () => { w.S = daten(); w.render(); await pause(); },
  };
}

module.exports = { reiter, pause };
