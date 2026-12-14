'use strict';
// The player card: the picture itself, the files for the game, and the hub's window with its invisible card between two games.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spielerkarte } = require('../addon/spielerkarte.js');
const { erstelle } = require('../addon/spielerbilder.js');
const { fensterTeile } = require('../addon/main.js');
const { laufend, ICH, MEIN } = require('./laufend.js');
const { reiter } = require('./reiter.js');
const { sicher } = require('./umgebung.js');

const club = { name: 'Gentle Mates', kurz: 'M8', logo: 'logos/M8.svg' };
// Small check for XML: every element is closed in the right order, and no stray & or <.
function wohlgeformt(x) {
  const offen = [];
  for (const [, zu, name, rest] of x.matchAll(/<(\/?)([A-Za-z]+)([^<>]*)>/g)) { if (zu) assert.equal(offen.pop(), name); else if (!rest.endsWith('/')) offen.push(name); assert.doesNotMatch(rest.replace(/&#\d+;/g, ''), /&/); }
  assert.deepEqual(offen, []);
  assert.doesNotMatch(x.replace(/<[^<>]*>/g, '').replace(/&#\d+;/g, ''), /[<>&]/);
}

test('one, two and three players, with and without a photo, always valid', () => {
  for (const n of [1, 2, 3]) for (const art of ['gross', 'tafel', 'klein']) for (const foto of ['data:image/png;base64,AA==', null]) {
    const svg = spielerkarte({ leute: Array.from({ length: n }, (_, i) => ({ name: `P${i}`, foto, x: 55, y: 31 })), clubs: [club], farbe: '#a2206b' }, art);
    wohlgeformt(svg);
    assert.equal((svg.match(/clip-path/g) || []).length, n === 3 && art !== 'gross' ? 1 : n);
  }
});

test('the full name on the card, the short one on the score board, none on small pictures', () => {
  const karte = (art, c = club) => spielerkarte({ leute: [{ name: 'zen' }], clubs: [c], farbe: null }, art);
  assert.match(karte('gross'), />Gentle Mates</);
  assert.match(karte('tafel'), />M8</);
  assert.match(karte('tafel', { name: 'MIBR', kurz: 'MIB' }), />MIBR</, 'a short name does not need to be shortened');
  assert.doesNotMatch(karte('klein'), /Gentle|M8/);
  assert.match(karte('klein'), />Z</, 'the first letter instead of a photo');
  const zwei = spielerkarte({ leute: [{ name: 'a' }, { name: 'b' }], clubs: [club, { name: 'FURIA', kurz: 'FUR', logo: 'logos/F.png' }] }, 'gross');
  assert.equal((zwei.match(/logos&#47;|logos\//g) || []).length, 2, 'two clubs: only their logos');
  assert.doesNotMatch(zwei, /Gentle|FURIA/);
});

test('of a wide logo only the part is shown that the hub shows', () => {
  const svg = spielerkarte({ leute: [{ name: 'a' }], clubs: [{ ...club, teil: { x: 0, y: 0, w: 174, h: 268, iw: 1058, ih: 268 } }] }, 'gross');
  wohlgeformt(svg);
  assert.match(svg, /width:24\.7px;height:38\.0px/);
  assert.match(svg, /width:150\.0px;height:38\.0px/);
  assert.doesNotMatch(spielerkarte({ leute: [{ name: 'a' }], clubs: [{ ...club, teil: { x: '1"', w: 1 } }] }, 'gross'), /1&#34;|NaN/);
});

test('names and colors from the save cannot break out', () => {
  const svg = spielerkarte({ leute: [{ name: '<b>', foto: '"><script>', x: '1;}', y: 1 }], clubs: [{ name: '<i>&\u0001"', logo: "'x" }], farbe: 'red;}' }, 'gross');
  wohlgeformt(svg);
  assert.doesNotMatch(svg, /<script|<b>|<i>|red;/);
});

test('the files for the game: photo, face and club of the hub, the same match only once', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rlhu-')), fotos = path.join(dir, 'players'), ziel = path.join(dir, 'cards');
  fs.mkdirSync(fotos);
  fs.writeFileSync(path.join(fotos, 'A1.jpg'), 'eins');
  fs.writeFileSync(path.join(fotos, 'Ich und A2.png'), 'zwei');
  fs.writeFileSync(path.join(fotos, 'focus.json'), JSON.stringify({ 'A1.jpg': { x: 71, y: 12 } }));
  fs.writeFileSync(path.join(dir, 'adler.png'), 'logo');
  const s = laufend(), b = erstelle({ fs, fotos, ziel, engine: {} }), fx = { lineups: { [MEIN]: [ICH, 5], 10: [30] } }, logo = { pfad: (l) => path.join(dir, l), dunkel: () => true, teil: () => undefined };
  s.teams.find((t) => t.id === 10).logo = 'adler.png';
  s.teams.find((t) => t.id === MEIN).logo = 'fehlt.png';
  s.profile = { avatar: 'data:image/png;base64,SUNI' };
  const er = b.karten(s, fx, 10, '#123456', logo), svg = fs.readFileSync(er.gross, 'utf8');
  for (const teil of [Buffer.from('eins').toString('base64'), 'object-position:71% 12%', Buffer.from('logo').toString('base64'), 'invert(1)', 'Adler']) assert.ok(svg.includes(teil), teil);
  assert.notEqual(er.gross, er.tafel);
  const wir = fs.readFileSync(b.karten(s, fx, MEIN, null, logo).gross, 'utf8');
  assert.ok(wir.includes('SUNI') && wir.includes('Cham'), 'my own picture, and a club without a logo file keeps its name');
  const n = fs.readdirSync(ziel).length;
  assert.deepEqual(b.karten(s, fx, 10, '#123456', logo), er);
  assert.equal(fs.readdirSync(ziel).length, n);
  b.aufraeumen();
  assert.equal(fs.readdirSync(ziel).length, n);
  b.aufraeumen(Date.now() + 2 * 864e5);
  assert.deepEqual(fs.readdirSync(ziel), []);
  fs.rmSync(dir, { recursive: true });
  b.aufraeumen();
});

test('in the hub the card takes the place of the logo, in the RLCS it stays', async () => {
  const x = await reiter({ aenderung: (s) => { s.fixtures = []; } }), { w } = x, e = sicher(x, { art: 'show', ids: [31], partner: null, tag: '2028-02-27', bo: 3 });
  while (e.st === 'waiting') x.weiter();
  await x.neu();
  const fx = x.s.fixtures.find((f) => f.rlhu === e.id), gegner = (f) => { w.sideOf(f); return w.teamById(f.awayId); };
  const gross = w.crest(gegner(fx), 'big'), klein = w.crest(gegner(fx), 'small');
  assert.ok(gross.includes('rlhu-k-lang') && gross.includes('rlhu-k-kurz') && gross.includes('Adler'));
  assert.ok(klein.includes('crest logo small') && !klein.includes('>Adler<') && klein.includes('title="A2, Adler"'));
  assert.ok(w.crest(w.mySideTeam(fx), 'big').includes('Chamäleons'));
  assert.equal(w.mySideTeam(fx).abbrev, x.s.teams.find((t) => t.id === MEIN).abbrev, 'the kit is still the one of the club');
  assert.equal(w.crest(gegner({ id: 1, homeId: MEIN, awayId: 10 }), 'big'), '<div class="crest big">10.png</div>');
  assert.deepEqual(x.fehler, []);
});

test('the card between two games is drawn again with our names, and is not ready before that', async () => {
  for (const [stage, rlhu, neu] of [['showmatch', 1, true], ['league', 'l1', false], ['group', undefined, false]]) {
    const s = laufend(), klassen = new Set(['card', 'card-game', 'card-ready']), wachen = [], verlauf = [];
    s.fixtures = [{ id: 7, rlhu, stage, teamSize: 1, homeId: MEIN, awayId: 10, lineups: { [MEIN]: [ICH], 10: [30] } }];
    const melde = () => wachen.forEach((f) => f());
    const w = {
      console, S: { career: s }, Promise, sideOf: () => MEIN, teamById: (id) => s.teams.find((t) => t.id === id), mySideTeam: () => s.teams[0], crest: () => 'logo', logoSrc: String, compOf: () => ({ name: 'Hub' }), cardParams: () => ({ kind: 'game', fx: 7 }),
      MutationObserver: class { constructor(f) { this.f = f; } observe() { wachen.push(this.f); } disconnect() { wachen.length = 0; } },
      document: { documentElement: { classList: { contains: (k) => klassen.has(k), remove: (k) => { klassen.delete(k); }, add: (k) => { klassen.add(k); melde(); } } } },
    };
    w.bootCard = async () => { w.document.documentElement.classList.add('card-ready'); verlauf.push(klassen.has('card-ready')); w.sideOf(s.fixtures[0]); verlauf.push(w.teamById(10).name, w.compOf(s.fixtures[0]).name); };
    w.window = w;
    vm.createContext(w);
    vm.runInContext(fensterTeile(path.join(__dirname, '..', 'addon'), {}).karte, w);
    assert.equal(klassen.has('card-ready'), !neu);
    await new Promise((f) => setTimeout(f, 5));
    assert.equal(klassen.has('card-ready'), true);
    assert.deepEqual(verlauf, neu ? [false, 'A1', 'Feer Showmatch'] : []);
    assert.equal(w.compOf(s.fixtures[0]).name, { showmatch: 'Feer Showmatch', league: 'Ultimate League', group: 'Hub' }[stage]);
  }
  assert.equal(fensterTeile(path.join(__dirname, '..', 'addon'), {}, false).karte, null);
});
