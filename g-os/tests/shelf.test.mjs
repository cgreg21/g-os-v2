import assert from 'node:assert/strict';
import test from 'node:test';
import { itemName, ShelfList } from '../dist/shelf/models/shelf-list.js';
import { atEdge, isOver, shelfFrame, SHELF_WIDTH } from '../src/shelf/models/shelf-place.ts';

const file = (name) => ({ uri: `file:///tmp/${name}`, name });

test('files are kept once, links and texts as texts', () => {
  const list = new ShelfList();
  list.addFiles([file('a.txt'), file('b.png'), file('a.txt'), { uri: 'https://exemple.fr/page', name: 'page' }]);
  list.addText('  \n ');
  list.addText('Bonjour\n   à tous');
  list.addText('Bonjour\n   à tous');
  assert.deepEqual(list.items().map(itemName), ['a.txt', 'b.png', 'https://exemple.fr/page', 'Bonjour à tous']);
  assert.deepEqual(list.files().map(({ text }) => text), ['a.txt', 'b.png']);
});

test('what is taken leaves the shelf, and can come back', () => {
  const list = new ShelfList();
  list.addFiles([file('a'), file('b'), file('c')]);
  const [a, , c] = list.items();
  list.remove([a.id, c.id]);
  assert.deepEqual(list.items().map(itemName), ['b']);
  list.addFiles([file('a')]);
  assert.equal(new Set(list.items().map(({ id }) => id)).size, 2);
  list.clear();
  assert.equal(list.items().length, 0);
});

test('the shelf stays in the free area, at the height of the pointer', () => {
  const area = { x: 1920, y: 40, width: 1280, height: 700 };
  const right = shelfFrame(area, 0, 400);
  assert.equal(right.x + SHELF_WIDTH + 8, 3200);
  assert.equal(Math.round(right.y + right.height / 2), 400);
  assert.equal(shelfFrame(area, 1, 0).x, 1928);
  assert.equal(shelfFrame(area, 1, 0).y, 48);
  const low = shelfFrame(area, 0, 9999);
  assert.equal(low.y + low.height, 732);
  assert.equal(shelfFrame({ ...area, height: 300 }, 0, 100).height, 284);
});

test('only the chosen side of the screen opens it', () => {
  const monitor = { x: 1920, y: 0, width: 1280, height: 800 };
  assert.deepEqual([3199, 3188, 3187, 1920].map((x) => atEdge(monitor, 0, x)), [true, true, false, false]);
  assert.deepEqual([1920, 1931, 1932, 3199].map((x) => atEdge(monitor, 1, x)), [true, true, false, false]);
  const frame = { x: 100, y: 100, width: 50, height: 50 };
  assert.deepEqual([[90, 120], [80, 120], [165, 165], [166, 120]].map(([x, y]) => isOver(frame, x, y)), [true, false, true, false]);
});
