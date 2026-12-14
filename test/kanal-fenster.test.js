'use strict';
// The channel in "Socials" and the staff in "Agency": a small stand-in for the hub's page draws the tabs, behind it is the real ultimate.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { fensterTeile } = require('../addon/main.js');
const { start, ohnePartner } = require('./umgebung.js');
const { ICH, MEIN } = require('./laufend.js');
const { El, pause } = require('./dom.js');

const mit = (klasse, ...kinder) => { const e = new El('div'); e.className = klasse; e.append(...kinder); return e; };

async function oeffne({ tu, modus = true, tab = 'socials', fehlt, vorher = () => {} } = {}) {
  const x = start((s) => { s.wallet.balance = 100000; s.social.profile = { avatar: 'data:a', banner: 'data:b' }; });
  vorher(x);
  const fehler = [], rufe = [], meldungen = [], hoert = {};
  const p = { saveId: 'a' };
  const daten = () => ({ ok: true, version: '0.2.0', career: structuredClone(x.s), social: structuredClone(x.s.social), art: { backgrounds: ['arena 1.jpg'] }, logoLums: {}, saveId: p.saveId });
  let seite = null, panel = null, kachel = null, nav = null, html = '';
  const w = {
    Intl, console: { error: (...a) => fehler.push(a.map((e) => e.stack || e).join(' ')) }, S: daten(), tab, showToast: (text) => meldungen.push(text), addEventListener() {},
    isPlayerMode: () => modus, fmtFollowers: (n) => `${n}`, photoOf: () => null, logoSrc: (l) => `logos/${l}`,
    socialsHtml: () => 'POSTS DES HUBS', agencyHtml: () => '<div class="agency-page">FÜNF KACHELN</div>\n', fifaPanelHtml: ({ title, cls, attrs }) => `<div class="panel ${cls}"${attrs}>${title}</div>`,
    tabInnerHtml: () => (w.tab === 'socials' ? w.socialsHtml() : w.tab === 'agency' ? w.agencyHtml() : 'ANDERER REITER'),
    render() {
      html = w.tabInnerHtml();
      seite = /rlhu-u-ult rlhu-u-ka"/.test(html) ? mit('rlhu-u-ult rlhu-u-ka') : null;
      panel = html === 'POSTS DES HUBS' ? mit('panel-head', mit('panel-titles', 'Socials')) : null;
      kachel = html.includes('rlhu-u-ka-kachel') ? mit('panel rlhu-u-ka-kachel', mit('panel-body')) : null;
      nav = mit('', 'Socials');
    },
    I18N: { getLanguage: () => 'de', localeOf: () => 'de-DE', tl: (t, n) => t.replace('{n}', (n || {}).n), ordinal: (n) => `${n}.`, dir: () => 'ltr' },
    hub: { setDayNote: async ({ day, text }) => { assert.equal(day, 'rlhu'); rufe.push(JSON.parse(text)); const r = (tu || x.tu)(JSON.parse(text)); return r.ok ? { ...daten(), ...r } : r; } },
    DOMParser: class { parseFromString() { return { documentElement: new El('svg') }; } },
    document: {
      get activeElement() { return El.fokus || new El('body'); }, createElement: (t) => new El(t), addEventListener: (was, f) => { hoert[was] = f; },
      querySelector: (wahl) => (wahl === '.rlhu-u-ka' ? seite : wahl === '.fifa-main .panel-head' ? panel : wahl === '.rlhu-u-ka-kachel' ? kachel : wahl === '.nav [data-tab="socials"]' ? nav : null),
    },
  };
  if (fehlt) delete w[fehlt];
  w.window = w;
  El.fokus = null;
  vm.createContext(w);
  vm.runInContext(fensterTeile(path.join(__dirname, '..', 'addon'), {}).skripte.find((s) => s.includes('__rlhuKanal')), w);
  await pause();
  const wo = () => seite || panel || kachel, knopf = (f) => { const k = wo().querySelector(`[data-f="${f}"]`); assert.ok(k, `button ${f}`); return k; };
  return Object.assign(p, {
    x, w, fehler, rufe, meldungen, knopf, html: () => html, kachel: () => kachel, nav: () => nav, panel: () => panel, seite: () => seite, text: () => (seite || { textContent: '' }).textContent,
    klick: async (f) => { const k = knopf(f); k.focus(); k.klick(); await pause(); },
    neu: async () => { w.S = daten(); w.render(); await pause(); },
    reiter: async (name) => { hoert.click({ target: { closest: () => true } }); w.tab = name; w.render(); await pause(); },
    tag: async (n = 1) => { for (let i = 0; i < n; i++) { x.weiter(); x.s.fixtures = x.s.fixtures.filter((f) => f.played); } w.S = daten(); w.render(); await pause(); },
  });
}
// The whole staff on one level, hired in the engine and not in the window.
const leute = (x, stufe, ...rollen) => { x.tu({ art: 'start' }); ohnePartner(x); for (const r of rollen.length ? rollen : ['cutter', 'thumb', 'social', 'analyst']) assert.deepEqual(x.tu({ art: 'k-nimm', rolle: r, stufe }), { ok: true }); };

test('the posts of the hub stay the first page, the videos are one click away', async () => {
  const p = await oeffne();
  assert.equal(p.html(), 'POSTS DES HUBS');
  assert.match(p.panel().textContent, /Posts.*Videos/);
  assert.deepEqual(p.rufe, [], 'nothing is prepared before somebody looks');
  let gestoppt = 0;
  p.knopf('um-kanal').hoert.click[0]({ stopPropagation: () => { gestoppt++; } });
  await pause();
  assert.equal(gestoppt, 1, 'the click does not reach the panel of the hub');
  assert.deepEqual(p.rufe, [{ art: 'start' }]);
  assert.match(p.text(), /Noch gibt es kein Video von dir.*Lyon Major/s);
  assert.match(p.text(), /Meiste Abos/);
  await p.klick('um-posts');
  assert.equal(p.html(), 'POSTS DES HUBS');
  assert.equal(El.fokus.dataset.f, 'um-posts');
  assert.deepEqual([p.fehler, p.meldungen], [[], []]);
});

test('a click on a tab of the hub leads back to the posts, the choice is not remembered', async () => {
  const p = await oeffne();
  await p.klick('um-kanal');
  await p.reiter('socials');
  assert.equal(p.html(), 'POSTS DES HUBS');
  await p.klick('um-kanal');
  await p.reiter('home');
  assert.equal(p.html(), 'ANDERER REITER');
  await p.reiter('socials');
  assert.equal(p.html(), 'POSTS DES HUBS');
});

test('from no video to a running one', async () => {
  const p = await oeffne(), { x } = p;
  await p.klick('um-kanal');
  await p.klick('zum-team');
  assert.equal(p.w.tab, 'agency');
  assert.match(p.text(), /Dein Team.*Juna Fewick.*Anselm Rooktree/s);
  await p.klick('cutter-1');
  await p.klick('thumb-1');
  assert.deepEqual(p.rufe.slice(-2), [{ art: 'k-nimm', rolle: 'cutter', stufe: 1 }, { art: 'k-nimm', rolle: 'thumb', stufe: 1 }]);
  assert.equal(El.fokus.dataset.f, 'thumb-1', 'the keyboard stays on the same control');
  await p.reiter('socials');
  await p.klick('um-kanal');
  assert.match(p.text(), /Milo schneidet noch/);
  assert.equal(p.nav().querySelector('.nav-badge'), null);
  await p.tag(2);
  assert.match(p.text(), /welches Bild.*Reißerisch.*Ehrlich.*Mit Rivale.*Rivalität \+5/s);
  assert.ok(p.nav().querySelector('.nav-badge.dot'), 'the tab says that there is something to do');
  assert.deepEqual(x.s.rlhu.kanal.videos, [], 'nothing is uploaded before the button');
  await p.klick('bild-rival');
  assert.equal(p.knopf('bild-rival').attr['aria-pressed'], 'true');
  await p.klick('hoch');
  assert.deepEqual(p.rufe.at(-1), { art: 'k-hoch', id: 1, bild: 'rival' });
  const [v] = x.s.rlhu.kanal.videos;
  assert.match(p.text(), /Tag 1 von 7/);
  assert.match(p.text(), new RegExp(new Intl.NumberFormat('de-DE').format(Math.round(v.ganz.auf * 0.38))), 'the same number as in the save');
  assert.match(p.text(), /Kommentare.*Daumen hoch/s);
  assert.equal(p.nav().querySelector('.nav-badge'), null);
  await p.tag(7);
  assert.match(p.text(), /Das nächste Video kommt nach RLCS 1v1 Open/);
  assert.deepEqual([p.fehler, p.meldungen], [[], []]);
});

test('every state has its page: viral, without an editor, a break, waiting videos', async () => {
  const p = await oeffne({ vorher: (x) => leute(x, 1, 'cutter') }), { kanal, team } = p.x.s.rlhu;
  await p.klick('um-kanal');
  await p.tag(3);
  kanal.videos[0].viral = true;
  kanal.stapel.push({ id: 90, stoff: kanal.videos[0].stoff, st: 'wartet', fertig: null, bis: null });
  await p.neu();
  assert.match(p.text(), /Geht viral.*Warten auf den Cutter: 1/s);
  team.pause = true;
  await p.neu();
  assert.match(p.text(), /Dein Team macht Pause/);
  Object.assign(team, { pause: false, leute: { ...team.leute, cutter: null } });
  kanal.videos[0].tage = 7;
  await p.neu();
  assert.match(p.text(), /Ohne Cutter kommt kein neues Video/);
  Object.assign(kanal, { showBis: '2028-03-20' });
  team.leute.cutter = 1;
  await p.neu();
  assert.match(p.text(), /Ab 20\. März kann auch ein Showmatch wieder/);
  assert.deepEqual(p.fehler, []);
});

test('the list shows seven places around the player, and no number below the last one', async () => {
  const p = await oeffne({ vorher: (x) => leute(x, 1, 'thumb') }), { kanal } = p.x.s.rlhu, { players } = p.x.s;
  const zeilen = () => p.seite().querySelector('.rlhu-u-ka-rg').kinder[1].kinder.map((li) => li.kinder.map((k) => k.textContent));
  await p.klick('um-kanal');
  assert.equal(zeilen().length, 7);
  assert.deepEqual(zeilen().at(-1), ['', 'Ich', '0']);
  kanal.abos = 150000;
  await p.neu();
  assert.deepEqual(zeilen().slice(0, 2), [['1', 'A1', '420.000'], ['2', 'Ich', '150.000']]);
  assert.ok(players.some((q) => q.name === 'Alt'), 'in the save');
  assert.ok(!zeilen().some((z) => z[1] === 'Alt'), 'but nobody who has retired');
});

test('comments stay the same for a video and differ between a normal and a viral one', async () => {
  const p = await oeffne({ vorher: (x) => leute(x, 1, 'cutter') }), { kanal } = p.x.s.rlhu;
  const texte = () => p.seite().querySelector('.rlhu-u-ka-ko').kinder[1].kinder.map((li) => li.kinder[1].textContent);
  await p.klick('um-kanal');
  await p.tag(3);
  const normal = texte();
  assert.equal(new Set(normal).size, 3);
  await p.tag();
  assert.deepEqual(texte(), normal);
  kanal.videos[0].viral = true;
  await p.neu();
  assert.ok(texte().every((t) => !normal.includes(t)));
});

test('the tile in the agency shows the staff and opens their page, Escape leads back', async () => {
  const p = await oeffne({ tab: 'agency' });
  assert.match(p.html(), /FÜNF KACHELN<div class="panel clickable agency-panel rlhu-u-ka-kachel" role="button" tabindex="0">Dein Team<\/div><\/div>/);
  assert.match(p.kachel().textContent, /Cutter Noch niemand.*Gehälter im Monat 0/s);
  assert.deepEqual(p.rufe, []);
  p.kachel().hoert.keydown[0]({ key: 'Enter', preventDefault() {} });
  await pause();
  assert.deepEqual(p.rufe, [{ art: 'start' }]);
  assert.equal(El.fokus.dataset.f, 'zurueck');
  p.seite().kinder[0].hoert.keydown[0]({ key: 'Escape' });
  await pause();
  assert.equal(El.fokus, p.kachel());
  leute(p.x, 1);
  await p.neu();
  assert.match(p.kachel().textContent, /Milo Tarnbeck 2\.000.*8\.200/s);
  p.x.s.rlhu.team.pause = true;
  await p.neu();
  assert.match(p.kachel().textContent, /Dein Team macht Pause/);
  assert.deepEqual(p.fehler, []);
});

test('the staff: locked people, the price before hiring, letting go asks first', async () => {
  const p = await oeffne({ tab: 'agency', vorher: (x) => { x.s.players.find((q) => q.id === ICH).followers = 30000; } });
  p.kachel().klick();
  await pause();
  assert.match(p.text(), /Ab 150\.000 Followern/);
  assert.match(p.knopf('cutter-1').textContent, /Einstellen, 1\.000/);
  assert.equal(p.seite().querySelector('[data-f="cutter-2"]'), null);
  await p.klick('social-0');
  const geld = p.x.s.wallet.balance;
  await p.klick('ton-frech');
  assert.equal(p.x.s.rlhu.team.ton, 'frech');
  await p.klick('social-0');
  assert.equal(El.fokus.dataset.f, 'doch');
  await p.klick('doch');
  await p.klick('social-0');
  await p.klick('weg');
  assert.deepEqual(p.rufe.at(-1), { art: 'k-weg', rolle: 'social' });
  assert.equal(p.x.s.wallet.balance, geld);
  p.x.s.wallet.balance = 0;
  await p.klick('cutter-0');
  assert.match(p.meldungen.join(), /Geld/);
  assert.deepEqual(p.fehler, []);
});

test('the analyst: opponents can be chosen, each only once', async () => {
  const p = await oeffne({ tab: 'agency', vorher: (x) => leute(x, 1, 'analyst') });
  p.kachel().klick();
  await pause();
  const wahl = p.knopf('ziel0');
  assert.deepEqual(wahl.kinder.map((o) => [o.attr.value, o.attr.selected != null, o.attr.disabled != null]), [['15', true, false], ['13', false, true]]);
  wahl.hoert.change[0]({ target: { value: '13' } });
  await pause();
  assert.equal(p.meldungen.length, 1, 'twice the same club is refused');
  p.x.s.events.find((e) => e.id === 204).groups = [];
  await p.neu();
  assert.match(p.text(), /Wartet auf die Auslosung/);
  assert.deepEqual(p.fehler, []);
});

test('outside of the player career and with a missing function everything of the hub stays as it is', async () => {
  const p = await oeffne({ modus: false, tab: 'agency' });
  assert.equal(p.html(), '<div class="agency-page">FÜNF KACHELN</div>\n');
  const q = await oeffne({ fehlt: 'fifaPanelHtml' });
  assert.equal(q.fehler.length, 1);
  assert.match(q.fehler[0], /missing: fifaPanelHtml/);
  assert.equal(q.html(), '');
});

test('if the career cannot be prepared, the page says so and asks only once', async () => {
  const p = await oeffne({ tu: () => ({ ok: false, error: 'Nein.' }) });
  await p.klick('um-kanal');
  assert.equal(p.rufe.length, 1);
  assert.match(p.text(), /Nein\..*versuchen/s);
  await p.klick('start');
  assert.equal(p.rufe.length, 2);
});

test('names from the save stay text', async () => {
  const p = await oeffne({ vorher: (x) => { x.s.players.find((q) => q.id === ICH).name = '<img src=x>'; x.s.teams.find((c) => c.id === MEIN).colors = ['url(x)', null]; leute(x, 1, 'cutter'); } });
  await p.klick('um-kanal');
  await p.tag(3);
  assert.match(p.text(), /<img src=x>/);
  assert.deepEqual(p.fehler, []);
});
