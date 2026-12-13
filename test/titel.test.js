'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { aktivieren } = require('../addon/titel.js');
const { spielstand } = require('./spielstand.js');

// Like the hub: picks by state.locker.title, otherwise the highest. It receives a copy without locker.
function hub() {
  const engine = {
    teamById: (s, id) => s.teams.find((t) => t.id === id),
    matchTitleLines: (s) => [
      'fuenf\tRLCS_X_Elite\t',
      `@you\t${s.locker && s.locker.title === 'k:contender:2027:' ? 'RLCS_2026_Contender\tRLCS 2027 Contender' : 'RLCS_2026_Regional_Champion\tRLCS 2028 Regional Champion'}`,
    ],
  };
  const titles = { choices: (p) => p.titles.map((t) => ({ key: `k:${t.k}:${t.y}:${t.h || ''}`, display: t.k, year: t.y })) };
  const state = spielstand();
  const zeilen = () => { engine.teamById(state, 12); return engine.matchTitleLines({ ...state, locker: null }, [1]); };
  return { engine, titles, state, zeilen };
}

test('a chosen 1v1 title is in your own line with its real ID', () => {
  const h = hub();
  aktivieren(h);
  h.state.locker = { title: 'rlhu:1v1:worlds_champion:2027' };
  assert.deepEqual(h.zeilen(), ['fuenf\tRLCS_X_Elite\t', '@you\tRLCS_2026_1v1_World_Champion\tRLCS 2027 1v1 World Champion']);
});

test('a chosen title of the league is in your own line', () => {
  const h = hub();
  aktivieren(h);
  h.state.rlhu = { liga: { titel: [{ k: 'tore', div: 0, jahr: 2028, season: 2, datum: '2028-07-27', text: 'ULTIMATE LEAGUE 2028 TOP SCORER' }] } };
  h.state.locker = { title: 'rlhu:liga:tore:0:2028' };
  assert.equal(h.zeilen()[1], '@you\tRLCS_2026_Regional_Champion\tULTIMATE LEAGUE 2028 TOP SCORER');
  assert.ok(h.titles.choices(h.state.players[0]).some((t) => t.key === 'rlhu:liga:tore:0:2028' && t.kind === 'tore'));
});

test('a chosen 3v3 title the hub never awarded still reaches the game', () => {
  const h = hub();
  aktivieren(h);
  h.state.players[0].titles = [{ k: 'regional_champion', y: 2028 }];
  h.state.locker = { title: 'k:major_contender:2027:Boston' };
  assert.equal(h.zeilen()[1], '@you\tRLCS_2026_Major_1_Contender\tRLCS 2027 Boston Major Contender');
});

test('a chosen 3v3 title goes through the picker of the hub', () => {
  const h = hub();
  aktivieren(h);
  h.state.locker = { title: 'k:contender:2027:' };
  assert.equal(h.zeilen()[1], '@you\tRLCS_2026_Contender\tRLCS 2027 Contender');
});

test('without a choice or with an unknown title the hub decides', () => {
  const h = hub();
  const vorher = h.zeilen();
  aktivieren(h);
  assert.deepEqual(h.zeilen(), vorher);
  h.state.locker = { title: 'rlhu:1v1:worlds_champion:1999' };
  assert.deepEqual(h.zeilen(), vorher);
});

test('if your own line is missing, it is added', () => {
  const h = hub();
  h.engine.matchTitleLines = () => ['fuenf\tRLCS_X_Elite\t'];
  aktivieren(h);
  h.state.locker = { title: 'rlhu:2v2:contender:2027' };
  assert.deepEqual(h.zeilen(), ['fuenf\tRLCS_X_Elite\t', '@you\tRLCS_2026_Contender\tRLCS 2027 2v2 Contender']);
});

test('another save does not get the title of the previous one', () => {
  const h = hub();
  aktivieren(h);
  h.state.locker = { title: 'rlhu:1v1:worlds_champion:2027' };
  h.zeilen();
  const anderer = { ...spielstand(), locker: null };
  assert.match(h.engine.matchTitleLines(anderer, [1])[1], /2028 Regional Champion/);
});

test('the picker of the hub gets the duel titles only for your own player', () => {
  const h = hub();
  aktivieren(h);
  h.engine.teamById(h.state, 12);
  const ich = h.state.players[0];
  const auswahl = h.titles.choices(ich);
  assert.equal(auswahl[0].key, 'k:contender:2027:');
  assert.deepEqual(auswahl.find((t) => t.key === 'rlhu:1v1:worlds_champion:2027'), { key: 'rlhu:1v1:worlds_champion:2027', id: 'RLCS_2026_1v1_World_Champion', text: 'RLCS 2027 1v1 World Champion', display: 'RLCS 2027 1v1 World Champion', kind: 'worlds_champion', year: 2027 });
  assert.equal(h.titles.choices({ id: 5, titles: [] }).length, 0);
});

test('an error in the titles does not hold up the match', () => {
  const h = hub();
  const vorher = h.zeilen();
  const logs = [];
  aktivieren({ ...h, log: (m) => logs.push(m) });
  h.state.locker = { title: 'rlhu:1v1:worlds_champion:2027' };
  h.state.seasonHistory = 5;
  assert.deepEqual(h.zeilen(), vorher);
  assert.equal(h.titles.choices(h.state.players[0])[0].key, 'k:contender:2027:');
  assert.equal(logs.length, 2);
});

test('if something is missing in the hub, everything stays as it was', () => {
  const h = hub();
  const vorher = h.engine.matchTitleLines;
  assert.throws(() => aktivieren({ ...h, titles: {} }), /titles\.choices/);
  assert.equal(h.engine.matchTitleLines, vorher);
});
