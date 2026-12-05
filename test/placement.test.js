'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { resolveLength, resolveArea, computePlacement } = require('../src/placement');

test('resolveLength handles pixels and percentages', () => {
  assert.equal(resolveLength(120, 1000, 'x'), 120);
  assert.equal(resolveLength('25%', 1000, 'x'), 250);
  assert.equal(resolveLength(' 12.5% ', 800, 'x'), 100);
  assert.throws(() => resolveLength('12px', 800, 'x'), TypeError);
  assert.throws(() => resolveLength(NaN, 800, 'x'), TypeError);
});

test('resolveArea defaults to the full background', () => {
  assert.deepEqual(resolveArea(null, 640, 480), { x: 0, y: 0, width: 640, height: 480 });
});

test('resolveArea resolves mixed units and rejects out-of-bounds areas', () => {
  assert.deepEqual(resolveArea({ x: '10%', y: 20, width: '50%', height: 100 }, 1000, 500), {
    x: 100,
    y: 20,
    width: 500,
    height: 100,
  });
  assert.throws(() => resolveArea({ x: 900, width: 200 }, 1000, 500), RangeError);
  assert.throws(() => resolveArea({ width: 0 }, 1000, 500), RangeError);
  assert.throws(() => resolveArea({ x: -1 }, 1000, 500), RangeError);
});

const area = { x: 100, y: 50, width: 400, height: 200 };

test('contain keeps aspect ratio and centers', () => {
  const p = computePlacement({ artWidth: 1000, artHeight: 1000, area });
  assert.deepEqual([p.width, p.height, p.left, p.top], [200, 200, 200, 50]);
  assert.deepEqual(p.visible, { left: 200, top: 50, width: 200, height: 200, cropLeft: 0, cropTop: 0 });
});

test('alignment options move the artwork inside the area', () => {
  const left = computePlacement({ artWidth: 10, artHeight: 10, area, alignX: 'left' });
  const right = computePlacement({ artWidth: 10, artHeight: 10, area, alignX: 'right' });
  assert.equal(left.left, 100);
  assert.equal(right.left, 300);
  const top = computePlacement({ artWidth: 20, artHeight: 10, area, alignY: 'top' });
  const bottom = computePlacement({ artWidth: 20, artHeight: 10, area, alignY: 'bottom' });
  assert.equal(top.top, 50);
  assert.equal(bottom.top, 50); // 2:1 artwork fills the 2:1 area exactly
});

test('scale shrinks the fitted size around the alignment point', () => {
  const p = computePlacement({ artWidth: 100, artHeight: 100, area, scale: 0.5 });
  assert.deepEqual([p.width, p.height, p.left, p.top], [100, 100, 250, 100]);
});

test('cover fills the area and is clipped to it', () => {
  const p = computePlacement({ artWidth: 100, artHeight: 100, area, fit: 'cover' });
  assert.deepEqual([p.width, p.height], [400, 400]);
  assert.deepEqual(p.visible, { left: 100, top: 50, width: 400, height: 200, cropLeft: 0, cropTop: 100 });
});

test('fill stretches to the area', () => {
  const p = computePlacement({ artWidth: 100, artHeight: 300, area, fit: 'fill' });
  assert.deepEqual([p.width, p.height, p.left, p.top], [400, 200, 100, 50]);
});

test('offsets move the artwork and can push it fully out of view', () => {
  const p = computePlacement({ artWidth: 100, artHeight: 100, area, offsetX: 10, offsetY: -5 });
  assert.deepEqual([p.left, p.top], [210, 45]);
  assert.equal(p.visible.top, 50);
  assert.equal(p.visible.cropTop, 5);
  const gone = computePlacement({ artWidth: 100, artHeight: 100, area, offsetX: 5000 });
  assert.equal(gone.visible, null);
});

test('invalid inputs are rejected', () => {
  assert.throws(() => computePlacement({ artWidth: 0, artHeight: 10, area }), RangeError);
  assert.throws(() => computePlacement({ artWidth: 10, artHeight: 10, area, scale: 0 }), RangeError);
  assert.throws(() => computePlacement({ artWidth: 10, artHeight: 10, area, fit: 'stretch' }), RangeError);
  assert.throws(() => computePlacement({ artWidth: 10, artHeight: 10, area, alignX: 'middle' }), RangeError);
  assert.throws(() => computePlacement({ artWidth: 10, artHeight: 10, area: { x: '1%', y: 0, width: 1, height: 1 } }), TypeError);
});
