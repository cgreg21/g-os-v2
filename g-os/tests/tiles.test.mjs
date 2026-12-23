import assert from 'node:assert/strict';
import test from 'node:test';
import { AssistState } from '../dist/tiling/models/assist-state.js';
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
