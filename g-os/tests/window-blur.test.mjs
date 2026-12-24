import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blurredWindows } from '../dist/blur/models/window-blur.js';
import { linkedAreas, logicalArea } from '../dist/core/models/backdrop-areas.js';

const area = (x, y, width, height) => ({ x, y, width, height });
const win = (frame, more = {}) => ({ frame, workspace: 0, minimized: false, wanted: true, ...more });
const small = area(100, 100, 200, 200);
const screen = area(0, 0, 1000, 800);

test('every chosen window gets a blur, those of the ignored applications do not', () => {
  assert.deepEqual(blurredWindows([win(small), win(area(250, 100, 200, 200)), win(area(600, 0, 50, 50), { wanted: false })]), [true, true, false]);
});

test('a window entirely under another has none, whatever covers it', () => {
  assert.deepEqual(blurredWindows([win(small), win(screen)]), [false, true]);
  assert.deepEqual(blurredWindows([win(small), win(screen, { wanted: false })]), [false, false]);
  assert.deepEqual(blurredWindows([win(small), win(small)]), [false, true], 'the same place');
  assert.deepEqual(blurredWindows([win(screen), win(small)]), [true, true], 'above, not under');
});

test('a minimised window covers nothing, and keeps its blur while it leaves', () => {
  assert.deepEqual(blurredWindows([win(small), win(screen, { minimized: true })]), [true, true]);
  assert.deepEqual(blurredWindows([win(small, { minimized: true }), win(screen)]), [true, true]);
});

test('only the windows seen together count', () => {
  assert.deepEqual(blurredWindows([win(small), win(screen, { workspace: 1 })]), [true, true]);
  assert.deepEqual(blurredWindows([win(small), win(screen, { workspace: null })]), [false, true]);
  assert.deepEqual(blurredWindows([win(small, { workspace: null }), win(screen)]), [true, true], 'still seen on the other workspaces');
});

test('a blur that changes reaches the ones above it, not the kept ones under it', () => {
  const areas = new Map([['low', small], ['high', area(150, 150, 200, 200)]]);
  const order = ['low', 'high'];
  const reaches = (from, to) => order.indexOf(from) < order.indexOf(to);
  assert.deepEqual([...linkedAreas(areas, (key) => key === 'low', reaches).keys()], ['low', 'high']);
  assert.deepEqual([...linkedAreas(areas, (key) => key === 'high', reaches).keys()], ['high']);
  assert.equal(linkedAreas(areas, (key) => key === 'high').size, 2, 'without an order, both');
});

test('the units of the stage cover the pixels, and stop at the edge of the screen', () => {
  const screen125 = { width: 1920, height: 1200 };
  const view = { scale: 1.25, originX: 0, originY: 0 };
  assert.deepEqual(logicalArea(area(1075, 5, 503, 267), screen125, view), area(860, 4, 403, 214));
  assert.deepEqual(logicalArea(area(1597, 6, 323, 579), screen125, view), area(1277, 4, 259, 464));
  assert.deepEqual(logicalArea(area(0, 0, 1920, 1200), screen125, { ...view, scale: 1.6666666269302368, originX: 100 }), area(100, 0, 1152, 720));
});
