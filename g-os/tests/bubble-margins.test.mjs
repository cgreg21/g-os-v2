import test from 'node:test';
import assert from 'node:assert/strict';
import { bubbleMargins } from '../src/osd/models/bubble-margins.ts';

const screen = { x: 1000, y: 0, width: 1500, height: 900 };
const free = { x: 1000, y: 50, width: 1500, height: 850 };
const margins = (top, right, bottom, left) => ({ margin_top: top, margin_left: left, margin_right: right, margin_bottom: bottom });

test('the bubble is under the bar, and touches the other sides without a Dock', () => {
  assert.deepEqual(bubbleMargins(screen, free, null), margins(50, 0, 0, 0));
});

test('a Dock that does not keep its place is avoided too, on its side only', () => {
  assert.deepEqual(bubbleMargins(screen, free, { position: 0, x: 1300, y: 820, width: 900, height: 70 }), margins(50, 0, 80, 0));
  assert.deepEqual(bubbleMargins(screen, free, { position: 1, x: 1010, y: 100, width: 70, height: 600 }), margins(50, 0, 0, 80));
  assert.deepEqual(bubbleMargins(screen, free, { position: 2, x: 2420, y: 100, width: 70, height: 600 }), margins(50, 80, 0, 0));
});

test('the place kept for the Dock is not counted twice', () => {
  assert.deepEqual(bubbleMargins(screen, { ...free, height: 758 }, { position: 0, x: 1300, y: 820, width: 900, height: 70 }), margins(50, 0, 92, 0));
});
