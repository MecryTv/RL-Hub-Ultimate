'use strict';
// The page "Sponsors" in the agency: a small stand-in for the hub's page draws it, behind it is the real ultimate.js. Today is 2028-02-23.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const R = require('../addon/regeln.js');
const { fensterTeile } = require('../addon/main.js');
const { start, spieler } = require('./umgebung.js');
const { ICH } = require('./laufend.js');
const { El, pause } = require('./dom.js');

const mit = (klasse, ...kinder) => { const e = new El('div'); e.className = klasse; e.append(...kinder); return e; };
const job = (id, brandName, mehr = {}) => ({ id, brandId: brandName.toLowerCase(), brandName, colour: '#0058A3', ink: '#FFDA1A', pid: ICH, kind: 'shoot', short: `Film ${brandName}`, mail: '', days: 2, weeks: 0, fee: 20000, posted: '2028-02-23', expires: '2028-03-05', ...mehr });

async function oeffne({ tu, sponsoren = { open: true, need: 50000 }, modus = true, sprache = 'de', jobs = [], aenderung } = {}) {
  const x = start((s, u) => {
    s.mediaOffers = jobs;
    Object.assign(u.engine, {
      sponsorsOpen: () => true, mediaFreeOn: () => null, agentOf: (st) => (st.agent ? { tier: st.agent.tier, name: 'Mira', pay: 0.06, bids: 1.6 } : null),
      acceptMediaOffer(st, id) {
        const o = st.mediaOffers.find((y) => y.id === id), until = R.plusTage(st.currentDate, o.days - 1);
        Object.assign(spieler(st, ICH), { absence: { since: st.currentDate, until, media: true, brand: o.brandName }, mediaFreeOn: R.plusTage(until, 31) });
        st.wallet.balance += o.fee;
        return Object.assign(o, { accepted: true, until }) && { ok: true };
      },
    });
    if (aenderung) aenderung(s, u);
  });
  const fehler = [], rufe = [], meldungen = [], p = { saveId: 'a' }, body = new El('body');
  const daten = () => ({ ok: true, version: '0.2.0', career: structuredClone(x.s), mediaOffers: structuredClone(x.s.mediaOffers), player: { sponsors: sponsoren }, saveId: p.saveId });
  let kachel = null, seite = null, klickAufReiter;
  const alleVon = (el) => { el.querySelectorAll = (wahl) => el.alle().slice(1).filter((e) => e.passt(wahl)); return el; };
  const w = {
    Intl, console: { error: (...a) => fehler.push(a.map((e) => e.stack || e).join(' ')) }, S: daten(), tab: 'agency', showToast: (text) => meldungen.push(text), addEventListener() {},
    isPlayerMode: () => modus, fmtMoney: (n) => `$${n}`, fifaPanelHtml: ({ title, cls }) => `PANEL ${title} ${cls}`, agencySponsorsPanelHtml: () => 'HUB-KACHEL', tabInnerHtml: () => `HUB ${w.tab === 'agency' ? w.agencySponsorsPanelHtml() : ''}`,
    render() {
      const html = w.tabInnerHtml();
      seite = html.includes('rlhu-u-ult') ? alleVon(Object.assign(mit('rlhu-u-ult rlhu-u-sx'), { clientWidth: 1868, clientHeight: 800 })) : null;
      kachel = html.includes('rlhu-u-sx-kachel') ? mit('rlhu-u-sx-kachel', mit('panel-body')) : null;
      p.html = html;
    },
    I18N: { getLanguage: () => sprache, localeOf: (l) => l, tl: (t, n) => t.replace(/\{(\w+)\}/g, (_, k) => (n || {})[k]), ordinal: String, dir: () => (sprache === 'ar' ? 'rtl' : 'ltr') },
    hub: { setDayNote: async ({ day, text }) => { assert.equal(day, 'rlhu'); rufe.push(JSON.parse(text)); const r = (tu || x.tu)(JSON.parse(text)); return r.ok ? { ...daten(), ...r } : r; } },
    DOMParser: class { parseFromString() { return { documentElement: new El('svg'), querySelectorAll: () => [] }; } },
    document: { body, get activeElement() { return El.fokus || body; }, createElement: (tag) => new El(tag), addEventListener: (_, f) => { klickAufReiter = f; }, querySelector: (wahl) => (wahl === '.rlhu-u-sx' ? seite : wahl === '.rlhu-u-sx-kachel' ? kachel : null) },
  };
  w.window = w;
  El.fokus = null;
  vm.createContext(w);
  vm.runInContext(fensterTeile(path.join(__dirname, '..', 'addon'), {}).skripte.find((s) => s.includes('__rlhuSponsoren)')), w);
  await pause();
  const knopf = (f) => { const k = seite.querySelector(`[data-f="${f}"]`); assert.ok(k, `button ${f} in ${seite.textContent.slice(0, 900)}`); return k; };
  return Object.assign(p, {
    x, w, fehler, rufe, meldungen, knopf, hat: (f) => !!seite.querySelector(`[data-f="${f}"]`), kachel: () => kachel, seite: () => seite, text: () => seite.textContent, ansage: () => body.kinder.find((k) => k.attr.role === 'status').textContent,
    auf: async () => { for (const f of kachel.hoert.click) f({ target: kachel }); await pause(); }, klick: async (f) => { const k = knopf(f); k.focus(); k.klick(); await pause(); },
    neu: async () => { w.S = daten(); w.render(); await pause(); }, reiter: () => { klickAufReiter({ target: { closest: () => ({}) } }); w.render(); },
    ich: () => x.s.rlhu.partner.ich, sp: () => x.s.rlhu.sponsor,
  });
}

test('the tile opens our page, partners and jobs stand in one list', async () => {
  const p = await oeffne({ jobs: [job(1, 'Nissen'), job(2, 'Razar', { fee: 35000 })] });
  assert.match(p.html, /PANEL Sponsors/);
  assert.deepEqual(p.rufe, [], 'nothing is prepared before somebody looks');
  await p.auf();
  assert.deepEqual(p.rufe, [{ art: 'start' }]);
  assert.match(p.text(), /Möchte dein Partner werden.*Film Razar.*Film Nissen/s, 'partners first, then the better paid job');
  assert.match(p.text(), /Platz frei.*Platz frei.*Platz frei/s);
  assert.match(p.text(), /Kalender.*Open 4/s);
  await p.klick('f-auftrag');
  assert.doesNotMatch(p.text(), /Möchte dein Partner/);
  await p.klick('f-partner');
  assert.doesNotMatch(p.text(), /Film Razar/);
  await p.klick('zurueck');
  assert.equal(p.seite(), null);
  assert.equal(El.fokus, p.kachel());
  assert.match(p.kachel().textContent, /3 warten auf Antwort.*2 Aufträge/s);
  assert.deepEqual([p.fehler, p.meldungen], [[], []]);
});

test('an offer of a partner: sign, see the goal, end it only after a second question', async () => {
  const p = await oeffne();
  await p.auf();
  const o = p.ich().angebote[0];
  await p.klick(`w-o-${o.k}`);
  assert.match(p.text(), /Hallo Ich.*Was versprichst du|Was versprichst du.*Hallo Ich/s);
  assert.equal(El.fokus.dataset.f, `w-o-${o.k}`, 'the keyboard stays on the card');
  assert.equal(p.hat('reden'), false, 'a brand that does not know me does not negotiate');
  await p.klick('stufe2');
  await p.klick('ja');
  assert.deepEqual(p.rufe.at(-1), { art: 'p-ja', k: o.k, stufe: 2 });
  const i = p.ich().plaetze.findIndex((v) => v && v.k === o.k);
  assert.equal(p.ich().plaetze[i].stufe, 2);
  assert.equal(El.fokus.dataset.f, `w-p${i}`, 'the button is gone, so the contract gets the focus');
  assert.match(p.ansage(), /Unterschrieben bei/);
  assert.deepEqual([p.fehler, p.meldungen], [[], []]);
});

test('ending a contract asks first, and the question does not stay open', async () => {
  const p = await oeffne();
  await p.auf();
  const o = p.ich().angebote.find((a) => a.k);
  await p.klick(`w-o-${o.k}`);
  await p.klick('ja');
  const i = p.ich().plaetze.findIndex(Boolean);
  await p.klick(`w-p${i}`);
  await p.klick('weg');
  assert.match(p.text(), /Wirklich auflösen/);
  assert.equal(El.fokus.dataset.f, 'doch', 'the safe answer has the focus');
  p.reiter();
  await p.auf();
  assert.doesNotMatch(p.text(), /Wirklich auflösen/);
  await p.klick(`w-p${i}`);
  await p.klick('weg');
  await p.klick('wirklich');
  assert.equal(p.ich().plaetze[i], null);
  assert.deepEqual(p.fehler, []);
});

test('declining goes on with the next request', async () => {
  const p = await oeffne({ jobs: [job(1, 'Nissen'), job(2, 'Razar')] });
  await p.auf();
  await p.klick('w-j-1');
  await p.klick('nein');
  assert.deepEqual(p.rufe.at(-1), { art: 's-nein', id: 1 });
  assert.equal(p.hat('w-j-1'), false);
  assert.ok(p.seite().contains(El.fokus), 'the keyboard is still on the page');
  assert.deepEqual(p.fehler, []);
});

test('a job shows what it costs before it is taken, and can be taken', async () => {
  const p = await oeffne({ jobs: [job(1, 'Nissen'), job(2, 'Alienwear', { kind: 'campaign', weeks: 2, days: 0, fee: 83000 })] });
  await p.auf();
  assert.match(p.knopf('w-j-1').textContent, /passt/);
  assert.match(p.knopf('w-j-2').textContent, /verpasst 1v1 Open/);
  await p.klick('w-j-2');
  assert.match(p.text(), /Du würdest 1v1 Open verpassen/);
  assert.match(p.text(), /Verhandeln kannst du, sobald/);
  await p.klick('f-passt');
  assert.equal(p.hat('w-j-2'), false);
  await p.klick('w-j-1');
  const geld = p.x.s.wallet.balance;
  await p.klick('ja');
  assert.equal(p.x.s.wallet.balance - geld, 20000);
  assert.match(p.ansage(), /Unterschrieben bei Nissen/);
  assert.deepEqual({ ...p.w.__rlhuSponsoren.auftragsTage() }, { '2028-02-23': 'Nissen', '2028-02-24': 'Nissen' }, 'for the calendars');
  await p.klick('f-alle');
  await p.klick('w-j-2');
  assert.match(p.text(), /Du bist bis 24\. Februar weg/);
  assert.equal(p.knopf('ja').attr.disabled, '');
  assert.deepEqual([p.fehler, p.meldungen], [[], []]);
});

test('negotiating: choose, ask, hear the answer, and no second try', async () => {
  const p = await oeffne({ jobs: [job(1, 'Nissen')] });
  await p.auf();
  p.sp().marken['h-nissen'] = { p: 4, seit: '2028-01-01' };
  await p.neu();
  await p.klick('w-j-1');
  assert.equal(p.knopf('reden').attr.disabled, '', 'first choose what');
  assert.match(p.knopf('was-geld').textContent, /\$23000 statt \$20000.*45 %/s);
  await p.klick('was-spaeter');
  assert.equal(p.knopf('ab').kinder[0].attr.value, '2028-02-24');
  assert.match(p.knopf('ab').textContent, /verpasst 1v1 Open/);
  await p.klick('was-geld');
  await p.klick('reden');
  assert.deepEqual(p.rufe.at(-1), { art: 's-rede', id: 1, was: 'geld' });
  const { ok } = p.x.s.mediaOffers[0].rlhu.v;
  assert.match(p.ansage(), ok ? /Nissen ist einverstanden/ : /Nissen lässt sich nicht/);
  assert.match(p.text(), ok ? /Mehr Geld:\s+Nissen ist einverstanden/ : /Mehr Geld:\s+Nissen lässt sich nicht/);
  assert.equal(p.hat('reden'), false);
  assert.equal(El.fokus.dataset.f, 'ja');
  assert.deepEqual([p.fehler, p.meldungen], [[], []]);
});

test('a job for later: agreed, seen in the list, called off after a question', async () => {
  const p = await oeffne({ jobs: [job(1, 'Nissen', { rlhu: { grund: 20000, v: { was: 'spaeter', ok: true }, ab: '2028-03-14' } }), job(2, 'Razar')] });
  await p.auf();
  await p.klick('w-j-1');
  assert.match(p.knopf('ja').textContent, /14\. März/);
  await p.klick('ja');
  assert.equal(p.sp().termin.ab, '2028-03-14');
  assert.deepEqual({ ...p.w.__rlhuSponsoren.auftragsTage() }, { '2028-03-14': 'Nissen', '2028-03-15': 'Nissen' });
  assert.match(p.knopf('w-j-1').textContent, /zugesagt für 14\. März/);
  await p.klick('w-j-2');
  assert.match(p.text(), /Du hast den Auftrag mit Nissen für den 14\. März zugesagt/);
  assert.equal(p.knopf('ja').attr.disabled, '');
  await p.klick('w-j-1');
  await p.klick('weg');
  assert.match(p.text(), /Das kostet dich 2 Punkte bei Nissen/);
  await p.klick('wirklich');
  assert.deepEqual([p.sp().termin, p.hat('w-j-1')], [null, false]);
  assert.deepEqual({ ...p.w.__rlhuSponsoren.auftragsTage() }, {});
  assert.deepEqual(p.fehler, []);
});

test('the task of the month: posting with one click', async () => {
  const p = await oeffne();
  await p.auf();
  const o = p.ich().angebote[0];
  await p.klick(`w-o-${o.k}`);
  await p.klick('ja');
  const i = p.ich().plaetze.findIndex(Boolean), v = p.ich().plaetze[i];
  v.auf = { monat: '2028-02', art: 'post', n: 1, start: 0, bis: '2028-02-29', st: 'offen' };
  await p.neu();
  await p.klick(`post-${i}`);
  assert.equal(v.auf.st, 'fertig');
  assert.match(p.text(), /Aufgabe des Monats, erledigt/);
  for (const [art, text] of [['mans', /2 Runden Mans spielen.*0 von 2/s], ['scrim', /Ein Scrim gewinnen/], ['liga', /Ein Ligaspiel gewinnen/], ['show', /Showmatch mit .* spielen/]]) { v.auf = { ...v.auf, art, n: art === 'mans' ? 2 : 1, st: 'offen' }; await p.neu(); assert.match(p.text(), text); }
  assert.deepEqual(p.fehler, []);
});

test('the page with all brands: four columns, becoming ambassador and stepping down', async () => {
  const p = await oeffne({ jobs: [job(1, 'Nissen')] });
  await p.auf();
  Object.assign(p.sp().marken, { flinqo: { p: 15 }, zingaroo: { p: 7 }, 'h-nissen': { p: 3 } });
  p.sp().hub['h-nissen'] = { n: 'Nissen', f: '#c00', i: '#fff' };
  await p.neu();
  await p.klick('s-marken');
  const spalten = ['marken0', 'marken1', 'marken2'].map((r) => p.seite().querySelector(`[data-rolle="${r}"]`));
  assert.deepEqual(spalten.map((l) => l.kinder.length), [22, 1, 2]);
  assert.match(spalten[1].textContent, /Nissen.*fragt an/s);
  assert.match(p.text(), /0 von 2/);
  await p.klick('bot-flinqo');
  assert.deepEqual(p.sp().botschafter.map((b) => b.k), ['flinqo']);
  assert.match(p.ansage(), /Botschafter von Flinqo/);
  assert.equal(El.fokus.dataset.f, 'amt-flinqo');
  await p.klick('amt-flinqo');
  await p.klick('doch');
  await p.klick('amt-flinqo');
  await p.klick('wirklich');
  assert.deepEqual(p.sp().botschafter, []);
  assert.deepEqual(p.fehler, []);
});

test('partners of the club: seen and recommended', async () => {
  const p = await oeffne();
  await p.auf();
  await p.klick('s-club');
  const x = p.x.s.rlhu.partner.club, { k } = x.angebote[1];
  await p.klick(`w-o-${k}`);
  assert.match(p.text(), /unterschreibt jeden Montag/);
  await p.klick('ja');
  assert.equal(x.empf, k);
  assert.match(p.text(), /Empfohlen/);
  await p.klick('ja');
  assert.equal(x.empf, null);
  assert.equal(p.seite().querySelector('[data-rolle="clubmarken"]').kinder.length, 16 - x.angebote.length);
  assert.deepEqual(p.fehler, []);
});

test('below 50,000 followers there are no jobs yet, but the partners are there', async () => {
  const p = await oeffne({ sponsoren: { open: false, need: 50000 }, jobs: [job(1, 'Nissen')] });
  await p.auf();
  assert.match(p.text(), /Aufträge bekommst du ab 50\.000 Followern auf Y/);
  assert.equal(p.hat('w-j-1'), false);
  assert.deepEqual(p.fehler, []);
});

test('outside of the player career everything of the hub stays as it is', async () => {
  const p = await oeffne({ modus: false });
  assert.deepEqual([p.html, p.rufe, p.fehler], ['HUB HUB-KACHEL', [], []]);
});

test('if the career cannot be prepared, the page says so, asks only once, and the next career starts fresh', async () => {
  let kaputt = true;
  const p = await oeffne({ tu: (a) => (kaputt ? { ok: false, error: 'Nein.' } : p.x.tu(a)) });
  await p.auf();
  assert.equal(p.rufe.length, 1);
  assert.match(p.text(), /Nein\./);
  await p.klick('start');
  assert.equal(p.rufe.length, 2);
  kaputt = false;
  p.saveId = 'b';
  await p.neu();
  assert.equal(p.seite(), null, 'the page of the hub again');
  await p.auf();
  assert.match(p.text(), /Platz frei/);
});

test('nothing can be decided while a match is waiting', async () => {
  const p = await oeffne({ jobs: [job(1, 'Nissen')] });
  await p.auf();
  p.x.s.pendingMatch = { seriesId: 1 };
  await p.neu();
  assert.equal(p.knopf('ja').attr.disabled, '');
  await p.klick('w-j-1');
  assert.deepEqual([p.knopf('ja').attr.disabled, p.knopf('nein').attr.disabled, p.knopf('zurueck').attr.disabled], ['', '', undefined]);
  assert.deepEqual(p.fehler, []);
});

test('a new agent is noticed, once', async () => {
  const p = await oeffne();
  await p.auf();
  p.x.s.agent = { tier: 'castell' };
  await p.neu();
  await p.neu();
  assert.deepEqual(p.rufe, [{ art: 'start' }, { art: 's-blick' }]);
  assert.equal(p.sp().berater.name, 'Mira');
});

test('every state of a contract can be drawn, also without a club', async () => {
  const p = await oeffne();
  await p.auf();
  const pt = p.ich(), vertrag = (mehr) => ({ k: 'flinqo', v: 'zuschauer', seit: '2028-02-23', ende: '2028-03-01', lohn: 4500, raten: 0, stufe: 1, ziel: { g: 'follower', n: 5000 }, sicher: 0, start: 299000, r: 0, st: 'laeuft', ...mehr });
  const neu = { ...pt.angebote[0], k: 'flinqo', v: 'zuschauer' };
  p.sp().marken.flinqo = { p: 3 };
  const faelle = { 'endet in 7 Tagen.*1\\.000 von 5\\.000': {}, 'Ziel erreicht.*\\$9000.*15 %.*Verhandeln.*Verlängern': { st: 'geschafft', bis: '2028-03-08', erreicht: 5000, neu }, 'Ziel verfehlt:\\s+10 von 5\\.000.*Platz frei machen': { st: 'verfehlt', bis: '2028-03-08', erreicht: 10, neu: null }, 'gab es kein Turnier.*Verlängern': { st: 'ohne', bis: '2028-03-08', neu } };
  for (const [soll, mehr] of Object.entries(faelle)) {
    pt.plaetze[0] = vertrag(mehr);
    await p.neu();
    await p.klick('w-p0');
    assert.match(p.text(), new RegExp(soll, 's'));
  }
  p.x.s.userTeamId = -1;
  await p.neu();
  await p.klick('w-p1');
  assert.match(p.text(), /Ohne Club fragt gerade niemand an/);
  await p.klick('s-club');
  assert.match(p.text(), /Du hast gerade keinen Club/);
  assert.deepEqual(p.fehler, []);
});

test('negotiating the pay of a partner is one click', async () => {
  const p = await oeffne();
  await p.auf();
  const o = p.ich().angebote[0], { lohn } = o;
  p.sp().marken[o.k] = { p: 2 };
  await p.neu();
  await p.klick(`w-o-${o.k}`);
  await p.klick('reden');
  assert.deepEqual(p.rufe.at(-1), { art: 's-rede', k: o.k });
  assert.equal(o.lohn, o.rede.ok ? Math.round(lohn * 1.15 / 100) * 100 : lohn);
  assert.equal(p.hat('reden'), false);
  assert.deepEqual([p.fehler, p.meldungen], [[], []]);
});

test('lists stay where they are when the hub draws everything again', async () => {
  const p = await oeffne();
  await p.auf();
  await p.klick('s-marken');
  p.seite().querySelector('[data-rolle="marken0"]').scrollTop = 300;
  p.knopf('s-marken').focus();
  p.w.render();
  assert.equal(p.seite().querySelector('[data-rolle="marken0"]').scrollTop, 300);
  assert.ok(p.seite().contains(El.fokus));
});

test('all pages in all languages without a fault and without a missing text', async () => {
  for (const sprache of ['en', 'es', 'pt', 'fr', 'ar']) {
    const p = await oeffne({ sprache, jobs: [job(1, 'Nissen', { rlhu: { sonder: { was: 'titel', name: 'Open 3' } } }), job(2, 'Razar', { kind: 'campaign', weeks: 3, days: 0 })] });
    await p.auf();
    p.sp().marken['h-nissen'] = { p: 6 };
    await p.neu();
    for (const f of ['w-j-1', 'was-spaeter', 'w-j-2', 'w-p1', 's-marken', 's-club', 'zurueck']) await p.klick(f);
    assert.deepEqual([p.fehler, p.meldungen], [[], []], sprache);
  }
});
