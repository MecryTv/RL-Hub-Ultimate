'use strict';
// The wiki with a small stand-in for the hub's page: every page in every language, every link, and what survives an update of the hub.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { fensterTeile } = require('../addon/main.js');
const W = require('../addon/wiki.js');
const { karriere, archiv, turnier, playoffs, partie, spiel, zeile, club, rlhu } = require('./wiki-stand.js');
const { El, pause } = require('./dom.js');

const worte = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'addon', 'sprachen.json'), 'utf8'));
// These are in the hub's own dictionary.
const VOM_HUB = new Set(['Shots', 'Wins', 'Followers', 'Manager', 'Europe', 'South America', '%']);

// A real tournament with 16 clubs: groups, tree, line-ups and shared places
function gross(c) {
  const felder = Array.from({ length: 16 }, (_, i) => 30 + i);
  c.teams.push(...felder.map((id) => club(id, `Club ${id}`, 'eu', { logo: null })));
  const [A, B] = [felder.slice(0, 8), felder.slice(8)];
  const runde = (x, s) => [['open1', 0, 7, 0], ['open2', 3, 4, 3], ['win1', 0, 3, 0], ['elim1', 7, 4, 4], ['dec1', 3, 4, 3]].map(([id, a, b, w]) => ({ id: `E300${x}-${id}`, stage: 'group', bestOf: 1, a: { seed: a }, b: { seed: b }, teamA: s[a], teamB: s[b], winner: s[w], winsW: 1, winsL: 0 }));
  c.events.splice(1, 0, turnier(300, 'worlds', 'World Championship', '2027-12-01', '2027-12-05', 'done', felder.map((id, i) => [id, i < 8 ? 1000 : 0]), {
    mvpId: 1, groups: [{ prefix: 'E300A', seeds: A }, { prefix: 'E300B', seeds: B }],
    slots: [...runde('A', A), ...runde('B', B), ...playoffs(300, { ubr1a: [30, 33, 30], ubr1b: [31, 32, 31], lbr1a: [34, 37, 34], lbr1b: [35, 36, 35], qfa: [34, 33, 34], qfb: [32, 35, 32], sfa: [31, 34, 31], sfb: [32, 30, 30], final: [30, 31, 30, { fixtureId: 90 }] })],
  }));
  c.rlhu = rlhu(felder);
  c.fixtures.push(partie(90, { eventId: 300 }, '2027-12-05', 30, 31, [spiel([zeile(1, 3)], [zeile(8, 1)]), spiel([zeile(1, 2)], [zeile(8, 1)], true)], { bestOf: 3, stage: 'final' }));
}

async function fenster({ sprache = 'de', aendern = () => {}, hole, schmal = false } = {}) {
  const c = karriere(), a = archiv(), fehler = [], fremd = new Set(), hoert = {}, body = new El('body');
  aendern(c, a);
  class Teil extends El {
    get isConnected() { for (let e = this; e; e = e.eltern) if (e === body) return true; return false; }
    get offsetTop() { return 100; }
    append(...k) { for (const x of k) if (x instanceof El) x.remove(); super.append(...k); }
    remove() { super.remove(); this.eltern = null; }
    replaceChildren(...k) { for (const x of this.children) x.eltern = null; super.replaceChildren(...k); }
    dispatch(k, e = {}) { for (const f of this.hoert[k] || []) f({ target: this, key: e.key, stopPropagation() {}, ...e }); }
    klick() { if (!this.disabled) this.dispatch('click'); (hoert.click || []).forEach((f) => f({ target: this })); }
  }
  const uhr = { plus: 0 };
  const w = {
    Intl, Promise, Date: class extends Date { static now() { return Date.now() + uhr.plus; } }, console: { error: (...x) => fehler.push(x.map((e) => e.stack || e).join(' ')) }, addEventListener: (k, f) => (hoert[k] ||= []).push(f), matchMedia: () => ({ matches: schmal, addEventListener() {} }),
    S: { saveId: 'a', career: c, flags: { Germany: 'Germany.svg', France: 'France.svg' }, logoLums: {}, art: { backgrounds: ['art/backgrounds/A b.jpg', 'art/backgrounds/White.png'], background: 'art/backgrounds/A b.jpg' } },
    logoSrc: (x) => `logos/${x}`, photoOf: (id) => (id === 2 ? { file: 'Zoé.jpg', x: 50, y: 20 } : null), posterFileFor: (e) => (e.kind === 'major' ? `${e.name}.png` : null),
    I18N: { getLanguage: () => sprache, localeOf: () => (sprache === 'ar' ? 'ar-u-nu-latn' : sprache), tl: (text) => { if (!VOM_HUB.has(text)) fremd.add(text); return text; }, nationName: (n) => `Land ${n}`, dir: () => 'ltr' },
    hub: { getSeasonHistory: hole || (async () => a) },
    DOMParser: class { parseFromString() { return { documentElement: new Teil('svg') }; } },
    document: { get activeElement() { return El.fokus; }, createElement: (tag) => new Teil(tag) },
  };
  w.window = w;
  w.zeigen = true;
  w.render = () => { body.replaceChildren(); El.fokus = null; };
  vm.createContext(w);
  vm.runInContext(fensterTeile(path.join(__dirname, '..', 'addon'), {}).skripte.find((s) => s.includes('__rlhuWiki =')), w);
  // Like ultimate-fenster.js: after the hub has drawn its page, both parts are put back in.
  const neu = () => { w.render(); if (w.zeigen) body.append(w.__rlhuWiki.kopf(), w.__rlhuWiki.seite()); };
  neu();
  await pause();
  const suche = (f) => body.alle().filter(f), hat = (k, name) => k.tag === 'button' && (k.textContent.trim() === name || k.attr['aria-label'] === name);
  const knopf = (name, nr = 0) => { const b = suche((k) => hat(k, name))[nr]; assert.ok(b, `button ${name} in ${body.textContent.slice(0, 300)}`); return b; };
  return {
    w, c, uhr, fehler, fremd, body, neu, knopf, klick: (name, nr) => knopf(name, nr).klick(), text: () => body.textContent.replace(/\s+/g, ' '), suche, gehe: (...x) => w.__rlhuWiki.gehe(...x),
    h2: () => suche((k) => k.tag === 'h2')[0].textContent.trim().replace(/\s+/g, ' '), feld: suche((k) => k.tag === 'input')[0], roll: () => suche((k) => k.tag === 'main')[0], taste: (key) => (hoert.keydown || []).forEach((f) => f({ key, stopImmediatePropagation() {} })),
  };
}
const gesund = (x, wo = '') => { assert.deepEqual(x.fehler, [], wo); assert.doesNotMatch(x.text(), /undefined|NaN|null|\[object|Invalid|could not be shown|konnte nicht/, wo); };

test('the main page counts its articles, and more come with the archive', async () => {
  let fertig;
  const x = await fenster({ hole: () => new Promise((f) => { fertig = f; }) });
  assert.equal(x.h2(), 'Willkommen im Wiki');
  const laufend = W.sammle(karriere()), alle = W.sammle(karriere(), [W.saison(archiv())]), zahl = (ix) => ix.spieler.size + ix.clubs.size + ix.turniere.size + ix.partien.size;
  assert.match(x.text(), new RegExp(`Artikel: ${zahl(laufend)}`));
  fertig(archiv());
  await pause();
  assert.match(x.text(), new RegExp(`Artikel: ${zahl(alle)}`));
  assert.ok(zahl(alle) > zahl(laufend));
  gesund(x);
});

for (const sprache of ['de', 'en', 'es', 'pt', 'fr', 'ar']) {
  test(`every page, every tab and every link in ${sprache}`, async () => {
    const x = await fenster({ sprache, aendern: gross });
    const ix = W.sammle(x.c, [W.saison(archiv())]), namen = new Set();
    const ziele = [...[...ix.spieler.keys()].map((id) => ['spieler', id]), ...[...ix.clubs.keys()].map((id) => ['club', id]), ...[...ix.turniere.keys()].map((id) => ['turnier', id]), ...[...ix.partien.keys()].map((id) => ['partie', id]),
      ...ix.liga.div.map((_, i) => ['liga', i]), ...['haupt', 'turniere', 'clubs', 'spielerliste', 'partienliste', 'wechsel', 'rangliste'].map((typ) => [typ, null])];
    for (const [typ, id] of ziele) {
      x.gehe(typ, id);
      gesund(x, `${typ} ${id}`);
      const reiter = x.suche((k) => k.attr.role === 'tab').length;
      for (let i = 0; i < Math.max(1, reiter); i++) {
        const hier = () => { x.gehe(typ, id); if (reiter) x.suche((k) => k.attr.role === 'tab')[i].klick(); };
        hier();
        gesund(x, `${typ} ${id} tab ${i}`);
        // In one language also every link, the same name only once per kind of page
        const links = () => x.suche((k) => k.className.includes('rlhu-w-link'));
        if (sprache === 'de') links().forEach((l, n) => { const name = `${typ} ${i} ${l.textContent}`; if (namen.has(name)) return; namen.add(name); hier(); links()[n].klick(); gesund(x, `${name} on ${id}`); assert.ok(x.h2()); });
      }
    }
    if (sprache === 'de') assert.ok(namen.size > 200, String(namen.size));
    assert.deepEqual([...x.fremd], [], 'not translated');
  });
}

test('a name is text and never becomes an element', async () => {
  const x = await fenster();
  x.gehe('spieler', 6);
  assert.equal(x.h2(), '<b>Sechs</b>');
  assert.equal(x.suche((k) => k.kinder.includes('<b>Sechs</b>')).every((k) => k.tag === 'bdi'), true);
});

test('a player: results, stations, titles, and nothing about a club nobody knows', async () => {
  const x = await fenster();
  x.klick('Deine Seite');
  assert.match(x.text(), /Ich spielt als Profi bei Chamäleons/);
  assert.match(x.text(), /Bestes Ergebnis: Platz 1 ?, Open 1 SAM/);
  assert.match(x.text(), /RLCS Boston Major Champion/);
  assert.doesNotMatch(x.text(), /hub_secret/);
  x.gehe('spieler', 7);
  assert.doesNotMatch(x.text(), /ohne Club|spielt als Profi/);
  x.gehe('spieler', 3);
  assert.match(x.text(), /Alt ist gerade ohne Club/);
  gesund(x);
});

test('a tournament: format, money, participants, groups and tree. Shared places only once', async () => {
  const x = await fenster({ aendern: gross });
  x.gehe('turnier', '2-300');
  for (const teil of ['Modus', 'Preisgeld', 'Teilnehmer', 'Gruppenphase', 'Playoffs', 'Statistik']) assert.ok(x.suche((k) => k.tag === 'h3' && k.textContent.trim().startsWith(teil)).length, teil);
  const plaetze = x.suche((k) => k.tag === 'td' && k.className.includes('rlhu-w-platz'));
  assert.deepEqual(plaetze.map((k) => [k.textContent.trim(), k.attr.rowspan]), [['1', '1'], ['2', '1'], ['3–4', '2'], ['5–6', '2'], ['7–8', '2'], ['9–12', '4'], ['13–16', '4']]);
  assert.match(x.text(), /Club 30 hat World Championship gewonnen. Das Finale gegen Club 31 endete 2:0/);
  // Without stored matches there are no line-ups, and so no cards
  x.gehe('turnier', '1-r120');
  assert.doesNotMatch(x.text(), /Teilnehmer Chamäleons/);
  assert.equal(x.suche((k) => k.tag === 'article').length, 0);
  gesund(x);
});

test('the Ultimate League has a page per division, its matches are in the lists, and the box names place and rating', async () => {
  const x = await fenster({ aendern: gross }), ix = W.sammle(x.c), { div } = ix.liga, finale = div[0].baum[3][0], sieger = finale.stand[0] > finale.stand[1] ? finale.a : finale.b;
  x.gehe('turniere');
  x.klick('Division 1');
  assert.match(x.h2(), /^Ultimate League 2027 Division 1$/);
  for (const teil of ['Playoffs', 'Gruppenphase']) assert.ok(x.suche((k) => k.tag === 'h3' && k.textContent.trim().startsWith(teil)).length, teil);
  assert.match(x.text(), new RegExp(`Club ${sieger} hat Ultimate League im Finale gegen Club \\d+ gewonnen`));
  assert.equal(x.suche((k) => k.className.includes('rlhu-w-spiel')).length, 15);
  x.gehe('club', 30);
  assert.match(x.text(), /Ultimate League Division 1 , Platz \d/);
  x.gehe('partie', finale.partie);
  assert.match(x.text(), /Ultimate League.*Bo7/);
  x.klick('Deine Seite');
  assert.match(x.text(), /2 Mans 1200 , Platz 2/);
  assert.match(x.text(), /6 Mans 1100 , Platz 1/);
  assert.doesNotMatch(x.text(), /4 Mans/, 'never played');
  x.feld.value = 'ultimate';
  x.feld.dispatch('input');
  assert.match(x.text(), /Ultimate League 2027, Division 1/);
  gesund(x);
});

test('an open without a known region is not called worldwide', async () => {
  const x = await fenster({ aendern: (c) => { delete c.userRegion; delete c.userTeamId; } });
  x.gehe('turnier', '2-202');
  assert.doesNotMatch(x.text(), /Weltweit/);
  x.gehe('turnier', '2-201');
  assert.match(x.text(), /Region Weltweit/);
});

test('the games of a match open with a click and close with a second one, a click beside it and Escape', async () => {
  const x = await fenster({ aendern: gross }), offen = () => x.suche((k) => k.className.includes('rlhu-w-einzeln')).length;
  x.gehe('turnier', '2-300');
  const knopf = () => x.knopf('Partie zeigen');
  knopf().klick();
  assert.deepEqual([offen(), knopf().attr['aria-expanded']], [1, 'true'], 'only here, not in the box as well');
  assert.match(x.text(), /Verlängerung.*MVP.*Zur Partie/);
  knopf().klick();
  assert.deepEqual([offen(), knopf().attr['aria-expanded']], [0, 'false']);
  knopf().klick();
  x.roll().klick();
  assert.equal(offen(), 0);
  knopf().klick();
  x.taste('Escape');
  assert.equal(offen(), 0);
  assert.equal(El.fokus, knopf());
});

test('search: results while typing, Enter opens the first one, Escape empties it', async () => {
  const x = await fenster(), tippe = (text) => { x.feld.value = text; x.feld.dispatch('input'); }, liste = () => x.suche((k) => k.className === 'rlhu-w-treffer')[0].textContent.replace(/\s+/g, ' ');
  x.feld.value = '';
  tippe('zoe');
  assert.match(liste(), /Zoé Adler/);
  x.feld.dispatch('keydown', { key: 'Escape' });
  assert.equal(x.feld.value + liste(), '');
  tippe('gibtsnicht');
  assert.match(liste(), /Nichts gefunden/);
  tippe('zoe');
  x.feld.dispatch('keydown', { key: 'Enter' });
  assert.deepEqual([x.h2(), x.feld.value], ['Zoé', '']);
});

test('back restores page, tab, filter and how far it was scrolled', async () => {
  const x = await fenster(), gewaehlt = () => x.suche((k) => k.attr['aria-selected'] === 'true' || k.attr['aria-pressed'] === 'true').map((k) => k.textContent.trim());
  x.klick('Weltrangliste');
  x.klick('EU');
  x.roll().scrollTop = 70;
  x.roll().dispatch('scroll');
  x.gehe('spieler', 1);
  x.klick('Partien', 1);
  x.klick('Zurück');
  assert.deepEqual([x.h2(), gewaehlt(), x.roll().scrollTop], ['Weltrangliste', ['EU'], 70]);
  x.klick('Zurück');
  assert.equal(x.h2(), 'Willkommen im Wiki');
  assert.equal(x.knopf('Zurück').disabled, true);
  for (let i = 0; i < 60; i++) x.gehe('spieler', 1 + (i % 2));
  for (let i = 0; i < 49; i++) x.klick('Zurück');
  assert.equal(x.knopf('Zurück').disabled, true, 'not more than 50 pages are kept');
});

test('an update of the hub: the page, its tab, the search and the open match stay', async () => {
  const x = await fenster({ aendern: gross });
  x.gehe('turnier', '2-300');
  x.knopf('Partie zeigen').klick();
  x.roll().scrollTop = 40;
  x.roll().dispatch('scroll');
  x.feld.value = 'zoe';
  El.fokus = x.feld;
  const vorher = x.roll();
  x.neu();
  await pause();
  assert.equal(x.roll(), vorher, 'nothing new, so nothing is drawn');
  assert.equal(El.fokus, x.feld);
  // One more match: the same page, drawn again
  x.w.S = { ...x.w.S, career: { ...x.c, currentDate: '2028-02-23' } };
  x.neu();
  await pause();
  assert.notEqual(x.roll(), vorher);
  assert.deepEqual([x.h2(), x.roll().scrollTop, x.feld.value], ['World Championship 2027', 40, 'zoe']);
  assert.equal(x.suche((k) => k.className.includes('rlhu-w-einzeln')).length, 1);
  gesund(x);
});

test('follows a match and a transfer without a restart', async () => {
  const x = await fenster();
  x.gehe('spieler', 4);
  assert.match(x.text(), /Vier spielt als Profi bei Dachse/);
  const c = structuredClone(x.c);
  c.players.find((p) => p.id === 4).teamId = 10;
  c.fixtures.push(partie(50, { eventId: 201 }, '2028-02-22', 10, 12, [spiel([zeile(4, 7)], [zeile(1, 0)])]));
  x.w.S = { ...x.w.S, career: c };
  x.neu();
  assert.match(x.text(), /Vier spielt als Profi bei Adler/);
  assert.match(x.text(), /Adler 1 : 0 Chamäleons/);
});

test('nothing is worked out while a match is running', async () => {
  const x = await fenster(), c = structuredClone(x.c), vorher = x.roll();
  Object.assign(c, { pendingMatch: 10, currentDate: '2028-02-23' });
  x.w.S = { ...x.w.S, career: c };
  x.neu();
  assert.equal(x.roll(), vorher);
  x.w.S = { ...x.w.S, career: { ...c, pendingMatch: null } };
  x.neu();
  assert.notEqual(x.roll(), vorher);
});

test('if the archive cannot be read, the running season stays and it is tried again later', async () => {
  let rufe = 0, kaputt = true;
  const x = await fenster({ hole: async () => { rufe++; if (kaputt) throw new Error('broken'); return archiv(); } });
  assert.equal(x.h2(), 'Willkommen im Wiki');
  x.klick('Turniere');
  assert.doesNotMatch(x.text(), /Boston Major/);
  x.neu();
  assert.deepEqual([rufe, x.fehler.length], [1, 1], 'not again and again');
  kaputt = false;
  x.uhr.plus = 11000;
  x.neu();
  await pause();
  assert.match(x.text(), /Boston Major/);
});

test('another career starts with its own main page and its own seasons', async () => {
  const x = await fenster();
  x.gehe('turnier', '1-103');
  x.w.S = { ...x.w.S, saveId: 'b', career: { ...karriere(), seasonHistory: [] } };
  x.neu();
  await pause();
  assert.equal(x.h2(), 'Willkommen im Wiki');
  x.klick('Turniere');
  assert.doesNotMatch(x.text(), /Boston Major/);
});

test('a career on its first day, and one without a club', async () => {
  const leer = { season: 1, startDate: '2026-10-01', currentDate: '2026-10-01', userPlayerId: 1, players: [{ id: 1, name: 'Ich', teamId: -1, rating: 60 }], teams: [], fixtures: [], events: [], regionEvents: {}, ranking: {}, seasonHistory: [] };
  const x = await fenster({ aendern: (c) => { for (const k of Object.keys(c)) delete c[k]; Object.assign(c, leer); } });
  for (const typ of ['haupt', 'turniere', 'clubs', 'spielerliste', 'partienliste', 'wechsel', 'rangliste']) { x.gehe(typ); gesund(x, typ); }
  x.klick('Deine Seite');
  for (const tab of ['Ergebnisse', 'Statistik']) x.klick(tab);
  gesund(x);
});

test('long lists show 60 rows, the button brings 120 more and keeps the place', async () => {
  const x = await fenster({ aendern: (c) => { for (let i = 0; i < 250; i++) c.players.push({ id: 1000 + i, name: `P${i}`, teamId: 13, rating: 40 }); } }), zeilen = () => x.suche((k) => k.tag === 'tr').length - 1;
  x.klick('Spieler');
  assert.equal(zeilen(), 60);
  x.roll().scrollTop = 500;
  x.roll().dispatch('scroll');
  x.klick('Mehr zeigen');
  assert.deepEqual([zeilen(), x.roll().scrollTop], [180, 500]);
});

test('in a narrow window the box is part of the article', async () => {
  for (const schmal of [false, true]) {
    const x = await fenster({ schmal });
    x.gehe('club', 12);
    assert.equal(x.suche((k) => k.tag === 'aside')[0].eltern.tag, schmal ? 'main' : 'div');
  }
});

test('using the wiki changes nothing in the save', async () => {
  const x = await fenster({ aendern: gross }), vorher = JSON.stringify(x.c);
  for (const [typ, id] of [['spieler', 1], ['club', 12], ['turnier', '2-300'], ['partie', 5], ['wechsel', null]]) x.gehe(typ, id);
  assert.equal(JSON.stringify(x.c), vorher);
});

test('the win rate counts matches, not single games', async () => {
  const x = await fenster({ aendern: (c) => { Object.assign(c.players.find((p) => p.id === 1).season, { games: 10, wins: 4, losses: 2 }); } });
  x.gehe('spieler', 1);
  x.klick('Statistik');
  assert.match(x.text(), /Partien Wins % Spiele/);
  assert.match(x.text(), /Saison 2 6 4 67 % 10 /);
  gesund(x);
});

test('league and Mans are in the wiki on the day they are opened', async () => {
  let x0;
  const x = await fenster({ aendern: (c, a) => { gross(c, a); x0 = c.rlhu; delete c.rlhu; } });
  x.gehe('turniere');
  assert.doesNotMatch(x.text(), /Ultimate League/);
  x.w.S = { ...x.w.S, career: { ...x.w.S.career, rlhu: x0 } };
  x.neu();
  assert.match(x.text(), /Ultimate League/);
});

test('another career at the same club on the same day gets its own page', async () => {
  const x = await fenster(), ich = x.c.userPlayerId;
  x.klick('Deine Seite');
  const c = structuredClone(x.c);
  c.players.find((p) => p.id === ich).name = 'Jemand anderes';
  x.w.S = { ...x.w.S, saveId: 'b', career: c };
  x.neu();
  assert.equal(x.h2(), 'Willkommen im Wiki');
});
