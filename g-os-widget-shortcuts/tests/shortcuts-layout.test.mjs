import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAP, shortcutsCompact, tileGrid, tileRows } from '../dist/app/shortcuts-layout.js';

const items = (count) => Array.from({ length: count }, (_, key) => ({ key, name: `n${key}`, gicon: null, run() {} }));

test('the tiles always fit in the room of the card', () => {
  for (const size of ['small', 'medium', 'large']) for (const labels of [true, false]) for (const count of [1, 3, 4, 7, 24])
    for (const [width, height] of [[290, 98], [96, 96], [258, 226], [600, 400]]) {
      const grid = tileGrid(count, size, labels, width, height);
      const rows = tileRows(items(count), grid).length;
      assert.ok(grid.columns * grid.width + GAP * (grid.columns - 1) <= width, `${size} ${count} ${width}`);
      assert.ok(rows * grid.height + GAP * (rows - 1) <= Math.max(height, grid.icon + 40), `${size} ${count} ${height}`);
      assert.ok(grid.width >= grid.icon);
    }
});

test('a few tiles share the whole line; many of them go on even lines', () => {
  assert.equal(tileGrid(2, 'medium', true, 290, 98).width, 142);
  assert.deepEqual(tileRows(items(6), tileGrid(6, 'medium', true, 290, 200)).map((row) => row.items.length), [3, 3]);
  assert.deepEqual(tileRows(items(4), tileGrid(4, 'medium', true, 258, null)).map((row) => row.items.length), [2, 2]);
});

test('a small card shows the first tiles, a menu shows them all', () => {
  assert.equal(tileRows(items(12), tileGrid(12, 'medium', true, 290, 98)).flatMap((row) => row.items).length, 4);
  assert.equal(tileRows(items(12), tileGrid(12, 'medium', true, 258, null)).flatMap((row) => row.items).length, 12);
});

test('the bar and the square format have one icon, the large format the shortcuts themselves', () => {
  assert.deepEqual(shortcutsCompact(items(3), 'line').controls, undefined);
  assert.equal(shortcutsCompact(items(3), 'square').pictures.length, 1);
  const four = shortcutsCompact(items(4), 'large');
  assert.deepEqual([four.pictures.length, four.controls.length], [0, 4]);
  const more = shortcutsCompact(items(5), 'large');
  assert.deepEqual([more.pictures.length, more.controls.length], [1, 3]);
  assert.equal(shortcutsCompact([], 'large').pictures.length, 1);
});
