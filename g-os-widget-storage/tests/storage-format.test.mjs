import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storageView, usedPercent } from '../dist/app/storage-format.js';

const bytes = (value) => `${value} o`;

test('the share in use is rounded and never above 100', () => {
  assert.equal(usedPercent({ total: 200, free: 50 }), 75);
  assert.equal(usedPercent({ total: 3, free: 1 }), 67);
  assert.equal(usedPercent({ total: 0, free: 0 }), 0);
  assert.equal(usedPercent({ total: 10, free: 20 }), 0);
});

test('a reading gives the texts and the ring', () => {
  const view = storageView({ total: 200, free: 50 }, '~', bytes);
  assert.equal(view.topText, 'Disque 75 %');
  assert.equal(view.valueText, '75 % utilise');
  assert.equal(view.ring, 75);
  assert.equal(view.ringLabel, '75%');
  assert.equal(view.freeText, '50 o libres');
  assert.equal(view.pathText, '~  |  200 o total');
});
