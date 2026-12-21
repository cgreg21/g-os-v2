import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planBlurSurface, isTranslucentAlpha, MAX_BLUR_RADIUS, MAX_CORNER_RADIUS } from '../dist/blur/models/blur-surface.js';

const base = {
  enabled: true,
  fillVisible: true,
  blurRadius: 12,
  corners: [12, 12, 12, 12],
};

test('a blur is planned only when the feature wants it and the fill is visible', () => {
  assert.equal(planBlurSurface(base).enabled, true);
  assert.equal(planBlurSurface({ ...base, enabled: false }).enabled, false);
  assert.equal(planBlurSurface({ ...base, fillVisible: false }).enabled, false);
  assert.equal(planBlurSurface({ ...base, enabled: false, fillVisible: false }).enabled, false);
});

test('corners are kept in logical pixels: the plan never scales them', () => {
  // The shader works in the actor's logical units; a corner of 12 stays 12 whatever the view scale.
  assert.deepEqual(planBlurSurface({ ...base, corners: [12, 12, 12, 12] }).corners, [12, 12, 12, 12]);
  assert.deepEqual(planBlurSurface({ ...base, corners: [0, 8, 0, 8] }).corners, [0, 8, 0, 8]);
});

test('the four corners keep their own radius, in order', () => {
  assert.deepEqual(planBlurSurface({ ...base, corners: [1, 2, 3, 4] }).corners, [1, 2, 3, 4]);
});

test('negative and non-finite values are clamped to zero', () => {
  const plan = planBlurSurface({ ...base, blurRadius: -5, corners: [-1, NaN, Infinity, 4] });
  assert.equal(plan.blurRadius, 0);
  assert.deepEqual(plan.corners, [0, 0, 0, 4]);
});

test('huge values are clamped to the documented maxima', () => {
  const plan = planBlurSurface({ ...base, blurRadius: 10_000, corners: [10_000, 0, 0, 0] });
  assert.equal(plan.blurRadius, MAX_BLUR_RADIUS);
  assert.equal(plan.corners[0], MAX_CORNER_RADIUS);
});

test('the request is not modified', () => {
  const request = { ...base, corners: [5, 5, 5, 5] };
  planBlurSurface(request);
  assert.deepEqual(request.corners, [5, 5, 5, 5]);
});

test('only a fill strictly between transparent and opaque lets a blur show through', () => {
  assert.equal(isTranslucentAlpha(0), false);
  assert.equal(isTranslucentAlpha(1), true);
  assert.equal(isTranslucentAlpha(204), true);
  assert.equal(isTranslucentAlpha(254), true);
  assert.equal(isTranslucentAlpha(255), false);
  assert.equal(isTranslucentAlpha(-1), false);
  assert.equal(isTranslucentAlpha(256), false);
  assert.equal(isTranslucentAlpha(NaN), false);
});
