import assert from 'node:assert/strict';
import test from 'node:test';
import { clampSize, cornerPosition, miniLayout, nearestCorner } from '../dist/mini-window/models/mini-window.js';

const area = { x: 100, y: 40, width: 1600, height: 900 };

test('the longest side of a window takes the size, and its shadow is left out', () => {
  assert.deepEqual(miniLayout({ x: 200, y: 100, width: 800, height: 400 }, { x: 180, y: 90, width: 840, height: 440 }, 400),
    { width: 400, height: 200, clone: { x: -10, y: -5, width: 420, height: 220 } });
  const tall = miniLayout({ x: 0, y: 0, width: 300, height: 900 }, { x: 0, y: 0, width: 300, height: 900 }, 360);
  assert.deepEqual([tall.width, tall.height], [120, 360]);
  const small = miniLayout({ x: 0, y: 0, width: 200, height: 100 }, { x: 0, y: 0, width: 200, height: 100 }, 360);
  assert.deepEqual([small.width, small.height], [200, 100], 'never larger than the window');
});

test('the view goes to the nearest corner', () => {
  const size = { width: 300, height: 200 };
  for (const corner of [1, 2, 3, 4]) assert.equal(nearestCorner(area, { ...cornerPosition(corner, area, size, 16), ...size }), corner);
  assert.deepEqual(cornerPosition(4, area, size, 16), { x: 1384, y: 724 });
  assert.deepEqual(cornerPosition(0, area, size, 16), cornerPosition(4, area, size, 16));
  assert.deepEqual([clampSize(20), clampSize(400.4), clampSize(5000)], [160, 400, 800]);
});
