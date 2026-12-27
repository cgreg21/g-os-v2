// The wallpaper that leaves and comes back with the overview, behind the bar and the Dock too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aroundCard, itemsShown, shownArea } from '../dist/overview/models/desktop-reach.js';

const screen = { x: 100, y: 0, width: 1536, height: 960 };
const workArea = { x: 100, y: 62, width: 1536, height: 838 };

test('it goes from the whole screen to the work area', () => {
  assert.deepEqual(shownArea(screen, workArea, 1), { x: 0, y: 0, width: 1536, height: 960 });
  assert.deepEqual(shownArea(screen, workArea, 0.5), { x: 0, y: 31, width: 1536, height: 899 });
  assert.deepEqual(shownArea(screen, workArea, 0), { x: 0, y: 62, width: 1536, height: 838 });
});

test('it goes past the card by the size of the bars, at the scale of the card', () => {
  const card = { width: 768, height: 419 };
  assert.deepEqual(aroundCard(shownArea(screen, workArea, 0), screen, workArea, card), { x: 0, y: 0, width: 768, height: 419 });
  assert.deepEqual(aroundCard(shownArea(screen, workArea, 1), screen, workArea, card), { x: 0, y: -31, width: 768, height: 480 });
});

test('a Dock on the left has its strip too', () => {
  const beside = { x: 170, y: 32, width: 1466, height: 928 };
  assert.deepEqual(aroundCard(shownArea(screen, beside, 1), screen, beside, beside), { x: -70, y: -32, width: 1536, height: 960 });
});

test('the widgets are gone halfway, and do not come back above the applications', () => {
  assert.deepEqual([0, 0.25, 0.5, 1].map(itemsShown), [1, 0.5, 0, 0]);
});
