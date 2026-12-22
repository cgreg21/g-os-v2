import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barFit } from '../dist/panel/models/bar-fit.js';

test('a top bar widget taller than the bar is scaled down, a smaller one fills its height', () => {
  assert.deepEqual(barFit(200, 100, 25), { width: 200, height: 100, scale: 0.25, itemWidth: 50 });
  assert.deepEqual(barFit(40, 15, 25), { width: 40, height: 25, scale: 1, itemWidth: 40 });
});

test('a canvas without a natural size takes a square of the bar height', () => {
  assert.deepEqual(barFit(0, 0, 28), { width: 28, height: 28, scale: 1, itemWidth: 28 });
});
