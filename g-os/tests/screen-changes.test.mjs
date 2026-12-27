// What is seen when a screen turns, changes, or is plugged in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { centered, coverScale, quarterTurns, transformsOf } from '../dist/screen-changes/models/screen-motion.js';

test('a turn goes the short way, and a flipped picture does not turn', () => {
  assert.deepEqual([[0, 1], [1, 0], [0, 3], [3, 0], [0, 2], [3, 1], [1, 1], [5, 6]].map(([from, to]) => quarterTurns(from, to)), [1, -1, -1, 1, 2, 2, 0, 1]);
  assert.equal(quarterTurns(0, 4), 0);
});

test('the pictures of a turn leave nothing empty in their frame', () => {
  const [wide, high] = [{ width: 1536, height: 960 }, { width: 960, height: 1536 }];
  assert.equal(coverScale(wide, wide), 1);
  assert.equal(coverScale(wide, high), 1.6);
  assert.deepEqual(centered(wide, high), { x: -288, y: 288 });
  // Halfway, the frame is a square: a scale halfway too still covers it.
  assert.ok((1 + coverScale(wide, high)) / 2 >= coverScale(wide, { width: 1248, height: 1248 }));
});

test('the transforms are read for each screen, even two that show the same picture', () => {
  const state = { serial: 1, monitors: [], properties: {}, logicalMonitors: [[0, 0, 1.25, 3, true, [['eDP-1', '', '', ''], ['DP-1', '', '', '']], {}], [1536, 0, 1, 0, false, [['DP-2', '', '', '']], {}]] };
  assert.deepEqual([...transformsOf(state)], [['eDP-1', 3], ['DP-1', 3], ['DP-2', 0]]);
});
