'use strict';
// The emblems of the eight training ranks (W-0023): club crests of the squad path, own drawings as SVG text.
const test = require('node:test');
const assert = require('node:assert/strict');
const { emblem, offen, teamwappen } = require('../addon/training-embleme.js');
const { RAENGE, TEAMS } = require('../addon/training-werte.js');
const teile = (svg, teil) => [...svg.matchAll(new RegExp(`<[^>]*data-teil="${teil}"[^>]*>`, 'g'))].map((m) => m[0]);
const alle = (s = 0) => RAENGE.map((r, t) => emblem(t, s, r.farbe));

test('an emblem is an SVG in the colour of its rank', () => {
  const svg = emblem(3, 0, RAENGE[3].farbe);
  assert.match(svg, /^<svg class="emb"[^>]*aria-hidden="true"/);
  assert.ok(svg.includes(RAENGE[3].farbe[0]));
  assert.match(svg, /width="64" height="72"/);
  assert.match(emblem(3, 0, RAENGE[3].farbe, 120), /width="120"/);
});

test('three stage chevrons, as many filled as the stage, none on Icon', () => {
  for (const s of [0, 1, 2]) {
    const stufen = teile(emblem(1, s, RAENGE[1].farbe), 'stufe');
    assert.equal(stufen.length, 3);
    assert.equal(stufen.filter((x) => /fill="url\(#/.test(x)).length, s + 1);
  }
  assert.equal(teile(emblem(7, 0, RAENGE[7].farbe), 'stufe').length, 0);
});

test('a rim from Playmaker, wings from Captain, a star on Pro, rays on Icon', () => {
  const zahl = (teil) => alle().map((svg) => teile(svg, teil).length > 0);
  assert.deepEqual(zahl('rand'), [false, false, false, false, true, true, true, true]);
  assert.deepEqual(zahl('fluegel'), [false, false, false, false, false, true, true, true]);
  assert.deepEqual(zahl('stern'), [false, false, false, false, false, false, true, false]);
  assert.deepEqual(zahl('strahlen'), [false, false, false, false, false, false, false, true]);
});

test('not placed yet: the shield as a dashed outline with a question mark', () => {
  const svg = offen(50);
  assert.match(svg, /^<svg class="emb rlhu-offen"[^>]*width="50"/);
  assert.match(svg, /stroke-dasharray/);
  assert.equal(teile(svg, 'frage').length, 1);
});

test('two emblems on one page never share a gradient', () => {
  const ids = (svg) => [...svg.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
  const a = ids(emblem(2, 1, RAENGE[2].farbe)), b = ids(emblem(2, 1, RAENGE[2].farbe));
  assert.ok(a.length >= 3);
  assert.equal(a.filter((id) => b.includes(id)).length, 0);
});

test('the cup teams and the rival have crests of their own: the shield with their symbol and colours, no stages', () => {
  const alle = Object.keys(TEAMS).map((k) => teamwappen(k, TEAMS[k].farbe, 40));
  assert.equal(new Set(alle.map((svg) => svg.replace(/rlhu-e\d+/g, ''))).size, 7);
  for (const [i, k] of Object.keys(TEAMS).entries()) {
    assert.match(alle[i], /^<svg class="emb"[^>]*width="40"/);
    assert.ok(alle[i].includes(TEAMS[k].farbe[0]) && !alle[i].includes('url(#SYM)') && !alle[i].includes('undefined'));
    assert.equal(teile(alle[i], 'stufe').length, 0);
  }
});
