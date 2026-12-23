import assert from 'node:assert/strict';
import test from 'node:test';
import { AssistState } from '../dist/tiling/models/assist-state.js';
import { movedSides, resizeZones } from '../dist/tiling/models/shared-edge.js';
import { cardGrid, cellsFrame, freeCells, nextPlace, placeAt, touchesDock } from '../dist/tiling/models/tiles.js';

const zone = (x, y, width, height) => ({ x, y, width, height });
const [LEFT, RIGHT] = [zone(0, 0, 3, 2), zone(3, 0, 3, 2)];

test('the edges of the screen give halves, quarters, thirds and the whole screen', () => {
  const screen = zone(100, 50, 1200, 800);
  assert.equal(placeAt(700, 400, screen), null);
  assert.equal(placeAt(20, 400, screen), null);
  assert.deepEqual(placeAt(100, 450, screen), LEFT);
  assert.deepEqual(placeAt(1299, 450, screen), RIGHT);
  assert.deepEqual(placeAt(100, 60, screen), zone(0, 0, 3, 1));
  assert.deepEqual(placeAt(1299, 849, screen), zone(3, 1, 3, 1));
  assert.equal(placeAt(700, 50, screen), 'maximized');
  assert.deepEqual([200, 700, 1200].map((x) => placeAt(x, 849, screen)), [zone(0, 0, 2, 2), zone(2, 0, 2, 2), zone(4, 0, 2, 2)]);
});

const walk = (start, ...directions) => directions.reduce((place, direction) => nextPlace(place, direction), start);

test('the shortcuts go through the widths, the sides and the rows', () => {
  assert.deepEqual(walk('floating', 'left'), LEFT);
  assert.deepEqual(walk('maximized', 'right'), RIGHT);
  assert.deepEqual(walk(LEFT, 'left'), zone(0, 0, 2, 2));
  assert.deepEqual(walk(LEFT, 'left', 'left'), zone(0, 0, 4, 2));
  assert.deepEqual(walk(LEFT, 'left', 'left', 'left'), LEFT);
  assert.deepEqual(walk(LEFT, 'right'), RIGHT);
  assert.deepEqual(walk(RIGHT, 'right'), zone(4, 0, 2, 2));
  assert.deepEqual(walk(zone(0, 0, 2, 2), 'right'), zone(2, 0, 2, 2));
  assert.deepEqual(walk(zone(4, 0, 2, 2), 'left', 'left'), zone(0, 0, 2, 2));
  assert.deepEqual(walk(LEFT, 'up'), zone(0, 0, 3, 1));
  assert.equal(walk(LEFT, 'up', 'up'), 'maximized');
  assert.deepEqual(walk(LEFT, 'up', 'down'), LEFT);
  assert.deepEqual(walk(LEFT, 'down', 'right'), zone(3, 1, 3, 1));
  assert.equal(walk(LEFT, 'down', 'down'), 'floating');
  assert.equal(walk('maximized', 'down'), 'floating');
});

test('the largest free zone is offered, the tallest first', () => {
  assert.deepEqual(freeCells([LEFT]), RIGHT);
  assert.deepEqual(freeCells([zone(0, 0, 2, 2)]), zone(2, 0, 4, 2));
  assert.deepEqual(freeCells([zone(0, 0, 3, 1)]), RIGHT);
  assert.deepEqual(freeCells([zone(0, 0, 3, 1), RIGHT]), zone(0, 1, 3, 1));
  assert.deepEqual(freeCells([zone(0, 0, 2, 2), zone(4, 0, 2, 2)]), zone(2, 0, 2, 2));
  assert.equal(freeCells([LEFT, RIGHT]), null);
});

test('a zone resized by hand still leaves the rest of the screen, and takes the shortcuts', () => {
  assert.deepEqual(freeCells([zone(0, 0, 3.5, 2)]), zone(3.5, 0, 2.5, 2));
  assert.deepEqual(freeCells([zone(0, 0, 3.5, 2), zone(3.5, 0, 2.5, 0.75)]), zone(3.5, 0.75, 2.5, 1.25));
  assert.equal(freeCells([zone(0, 0, 5, 2)]), null);
  assert.deepEqual(walk(zone(0, 0, 3.5, 2), 'left'), LEFT);
  assert.deepEqual(walk(zone(3.5, 0, 2.5, 2), 'right'), RIGHT);
  assert.deepEqual(walk(zone(1.5, 0, 2, 2), 'left'), zone(0, 0, 2, 2));
  assert.equal(walk(zone(0, 0, 3, 1.25), 'up'), 'maximized');
  assert.deepEqual(walk(zone(0, 0, 3, 1.25), 'down'), LEFT);
  assert.equal(walk(zone(0, 1.25, 3, 0.75), 'down'), 'floating');
});

const AREA = zone(0, 40, 1200, 800);
const none = () => ({ width: 0, height: 0 });
/** Pulls the sides of a window to the given pixels, and returns all the zones. */
const pull = (zones, key, after, { gap = 0, smallest = none } = {}) => {
  const all = new Map(Object.entries(zones));
  const before = cellsFrame(all.get(key), AREA, gap);
  const edges = { left: before.x, top: before.y, right: before.x + before.width, bottom: before.y + before.height, ...after };
  const frame = zone(edges.left, edges.top, edges.right - edges.left, edges.bottom - edges.top);
  return Object.fromEntries(resizeZones(all, key, movedSides(before, frame), frame, AREA, gap, smallest));
};

test('a pulled edge takes the windows on its other side along', () => {
  assert.deepEqual(pull({ a: LEFT, b: RIGHT }, 'a', { right: 700 }), { a: zone(0, 0, 3.5, 2), b: zone(3.5, 0, 2.5, 2) });
  assert.deepEqual(pull({ a: LEFT, b: RIGHT }, 'b', { left: 500 }), { a: zone(0, 0, 2.5, 2), b: zone(2.5, 0, 3.5, 2) });
  assert.deepEqual(pull({ a: LEFT, b: RIGHT }, 'a', {}), { a: LEFT, b: RIGHT });
  // Alone, or away from the edge.
  assert.deepEqual(pull({ a: LEFT, b: zone(4, 0, 2, 2) }, 'a', { right: 700 }), { a: zone(0, 0, 3.5, 2), b: zone(4, 0, 2, 2) });
});

test('an edge shared by several windows stays in one piece', () => {
  const [top, bottom] = [zone(0, 0, 3, 1), zone(0, 1, 3, 1)];
  assert.deepEqual(pull({ top, bottom, right: RIGHT }, 'top', { right: 700 }),
    { top: zone(0, 0, 3.5, 1), bottom: zone(0, 1, 3.5, 1), right: zone(3.5, 0, 2.5, 2) });
  // Four quarters: only the two of the row move, but a pulled corner moves the edge between the rows everywhere.
  const quarters = { top, bottom, topRight: zone(3, 0, 3, 1), bottomRight: zone(3, 1, 3, 1) };
  assert.deepEqual(pull(quarters, 'top', { right: 700 }),
    { ...quarters, top: zone(0, 0, 3.5, 1), topRight: zone(3.5, 0, 2.5, 1) });
  assert.deepEqual(pull(quarters, 'top', { right: 700, bottom: 540 }), {
    top: zone(0, 0, 3.5, 1.25), topRight: zone(3.5, 0, 2.5, 1.25), bottom: zone(0, 1.25, 3, 0.75), bottomRight: zone(3, 1.25, 3, 0.75),
  });
});

test('a pulled edge stops at the smallest size of the windows', () => {
  const smallest = (key) => ({ width: key === 'b' ? 400 : 0, height: 0 });
  assert.deepEqual(pull({ a: LEFT, b: RIGHT }, 'a', { right: 1100 }, { smallest }).b, zone(4, 0, 2, 2));
  const { a, b } = pull({ a: LEFT, b: RIGHT }, 'a', { right: 1190 });
  assert.ok(Math.abs(b.width - 0.6) < 0.001 && a.width + b.width === 6);
  // A window too large for its zone does not push the edge back.
  assert.deepEqual(pull({ a: LEFT, b: RIGHT }, 'a', { right: 620 }, { smallest: () => ({ width: 700, height: 0 }) }).a, LEFT);
});

test('a resized zone gives back the very pixels it was pulled to, with a gap too', () => {
  for (const gap of [0, 7, 12]) {
    for (let right = 300; right < 900; right += 13) {
      const { a, b } = pull({ a: LEFT, b: RIGHT }, 'a', { right }, { gap });
      const [one, two] = [a, b].map((cells) => cellsFrame(cells, AREA, gap));
      assert.equal(one.x + one.width, right);
      assert.equal(two.x, right + gap);
      assert.equal(two.x + two.width, 1200 - gap);
    }
  }
});

test('a zone touches the dock on its own edge only', () => {
  assert.deepEqual([0, 1, 2].map((position) => touchesDock(zone(0, 1, 3, 1), position)), [true, true, false]);
  assert.deepEqual([0, 1, 2].map((position) => touchesDock(zone(3, 0, 3, 1), position)), [false, false, true]);
});

test('the zones fill the free area, with the same gap everywhere', () => {
  const area = zone(10, 40, 1001, 601);
  assert.deepEqual(cellsFrame(zone(0, 0, 6, 2), area, 0), area);
  const [left, right] = [LEFT, RIGHT].map((cells) => cellsFrame(cells, area, 0));
  assert.equal(left.x + left.width, right.x);
  assert.equal(right.x + right.width, 1011);
  const [a, b] = [LEFT, RIGHT].map((cells) => cellsFrame(cells, area, 8));
  assert.deepEqual([a.x, a.y, a.height], [18, 48, 585]);
  assert.equal(b.x - (a.x + a.width), 8);
  assert.equal(b.x + b.width, 1003);
});

test('the cards of the offer are laid out in rows, and the keyboard goes through them', () => {
  assert.deepEqual(cardGrid(640, 5), { columns: 3, cardWidth: 205 });
  assert.deepEqual(cardGrid(640, 1), { columns: 1, cardWidth: 300 });
  assert.deepEqual(cardGrid(150, 4), { columns: 1, cardWidth: 150 });
  const state = new AssistState([1, 2, 3, 4, 5].map((id) => ({ id })), 640);
  assert.deepEqual(state.rows.map((row) => row.items.map(({ id }) => id)), [[1, 2, 3], [4, 5]]);
  state.move(state.columns);
  assert.equal(state.selected().id, 4);
  state.move(state.columns);
  assert.equal(state.selected().id, 5);
  state.move(-9);
  assert.equal(state.selected().id, 1);
});
