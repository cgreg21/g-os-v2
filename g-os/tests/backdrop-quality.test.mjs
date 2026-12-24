import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backdropQuality, reducedSize } from '../dist/core/models/backdrop-quality.js';

test('each choice costs less than the next one', () => {
  const [light, balanced, high] = [0, 1, 2].map(backdropQuality);
  assert.ok(light.reduction > balanced.reduction && balanced.reduction > high.reduction);
  assert.ok(light.period > balanced.period && balanced.period > high.period);
  assert.ok(light.keep > balanced.keep && balanced.keep > high.keep);
  assert.equal(high.reduction, 1);
  assert.equal(backdropQuality(9), balanced);
});

test('a reduced blur covers every pixel', () => {
  assert.equal(reducedSize(101, 4), 26);
  assert.equal(reducedSize(64, 2), 32);
  assert.equal(reducedSize(1, 4), 1);
});
