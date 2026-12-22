import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resizeZones } from '../dist/widget-system/models/desktop-geometry.js';

test('the resize zones cover the corners and what is left of the edges', () => {
  const zones = Object.fromEntries(resizeZones(100, 60).map(({ handle, ...rect }) => [handle.join(), rect]));
  assert.equal(Object.keys(zones).length, 8);
  assert.deepEqual(zones['-1,-1'], { x: 0, y: 0, width: 12, height: 12 });
  assert.deepEqual(zones['1,1'], { x: 88, y: 48, width: 12, height: 12 });
  assert.deepEqual(zones['0,1'], { x: 12, y: 48, width: 76, height: 12 });
  assert.deepEqual(zones['1,0'], { x: 88, y: 12, width: 12, height: 36 });
});

test('a widget narrower than two zones has no edge left', () => {
  assert.equal(resizeZones(20, 20).find(({ handle }) => handle.join() === '0,-1').width, 0);
});
