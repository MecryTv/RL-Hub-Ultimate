'use strict';
// Training matches free the keys the hub's career plugin takes for its buttons (W-0023).
const test = require('node:test');
const assert = require('node:assert/strict');
const { freigeben, befehl, reparieren } = require('../addon/training-tasten.js');

const BINDS = ['bind F2 "togglemenu settings"', 'bind Four "default_up; rlcareer_talk next; rlcareer_kickoff right"', 'bind One "default_down; rlcareer_tactic up"',
  'bind XboxTypeS_DPad_Up "default_up; rlcareer_tactic up"', 'bind XboxTypeS_DPad_Left "rlcareer_kickoff left"', ''].join('\r\n');

test('the keys with career commands, each with its binding before and without them', () => {
  assert.deepEqual(freigeben(BINDS), [
    { taste: 'Four', vorher: 'default_up; rlcareer_talk next; rlcareer_kickoff right', ohne: 'default_up' },
    { taste: 'One', vorher: 'default_down; rlcareer_tactic up', ohne: 'default_down' },
    { taste: 'XboxTypeS_DPad_Up', vorher: 'default_up; rlcareer_tactic up', ohne: 'default_up' },
    { taste: 'XboxTypeS_DPad_Left', vorher: 'rlcareer_kickoff left', ohne: '' },
  ]);
  assert.deepEqual(freigeben(null), []);
  assert.equal(befehl('One', 'default_down'), 'bind One "default_down"');
});

test('binds.cfg is put back only where a key still has its freed binding', () => {
  const paare = freigeben(BINDS);
  const frei = BINDS.replace('"default_down; rlcareer_tactic up"', '"default_down"').replace('"default_up; rlcareer_tactic up"', '"default_up"');
  const geaendert = frei.replace('bind XboxTypeS_DPad_Up "default_up"', 'bind XboxTypeS_DPad_Up "eigenes"');
  assert.equal(reparieren(geaendert, paare).split('\n').find((z) => z.startsWith('bind One')), 'bind One "default_down; rlcareer_tactic up"');
  assert.ok(reparieren(geaendert, paare).includes('bind XboxTypeS_DPad_Up "eigenes"'), 'a key the player changed himself stays');
  assert.equal(reparieren(BINDS, paare), null, 'nothing to put back');
});
