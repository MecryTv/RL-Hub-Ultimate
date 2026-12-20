'use strict';
// The emblems of the eight training ranks (W-0023): own drawings as SVG text.
const test = require('node:test');
const assert = require('node:assert/strict');
const { emblem } = require('../addon/training-embleme.js');
const { RAENGE } = require('../addon/training-werte.js');
const teile = (svg, teil) => [...svg.matchAll(new RegExp(`<[^>]*data-teil="${teil}"[^>]*>`, 'g'))].map((m) => m[0]);

test('an emblem is an SVG in the colour of its rank', () => {
  const svg = emblem(3, 0, RAENGE[3].farbe);
  assert.match(svg, /^<svg class="emb"[^>]*aria-hidden="true"/);
  assert.ok(svg.includes(RAENGE[3].farbe[0]));
  assert.match(svg, /width="64"/);
  assert.match(emblem(3, 0, RAENGE[3].farbe, 120), /width="120"/);
});

test('three stage diamonds, as many filled as the stage', () => {
  for (const s of [0, 1, 2]) {
    const stufen = teile(emblem(1, s, RAENGE[1].farbe), 'stufe');
    assert.equal(stufen.length, 3);
    assert.equal(stufen.filter((x) => /fill="url\(#/.test(x)).length, s + 1);
  }
});

test('Quasar has no stages but a crown, Nova and up have wings', () => {
  const q = emblem(7, 0, RAENGE[7].farbe);
  assert.equal(teile(q, 'stufe').length, 0);
  assert.equal(teile(q, 'krone').length, 1);
  assert.equal(teile(emblem(5, 0, RAENGE[5].farbe), 'fluegel').length, 1);
  assert.equal(teile(emblem(4, 0, RAENGE[4].farbe), 'fluegel').length, 0);
  assert.equal(teile(emblem(4, 0, RAENGE[4].farbe), 'krone').length, 0);
});

test('two emblems on one page never share a gradient', () => {
  const ids = (svg) => [...svg.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
  const a = ids(emblem(2, 1, RAENGE[2].farbe)), b = ids(emblem(2, 1, RAENGE[2].farbe));
  assert.ok(a.length >= 3);
  assert.equal(a.filter((id) => b.includes(id)).length, 0);
});
