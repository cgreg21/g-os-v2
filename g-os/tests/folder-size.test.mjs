// The folders of the applications take the size of what they hold.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { folderSize } from '../dist/overview/models/folder-size.js';

const parts = { columnsPerPage: 3, rowsPerPage: 3, item: 100, columnSpacing: 10, rowSpacing: 20, marginX: 40, marginY: 30, header: { width: 200, height: 60 }, arrow: 72, dots: 25 };
const of = (count, more = {}) => folderSize({ ...parts, count, ...more });

test('a folder has the rows and the columns that its applications fill', () => {
  assert.deepEqual(of(9), { grid: 360, width: 360, height: 60 + 340 + 30 });
  assert.deepEqual(of(5), { grid: 360, width: 360, height: 60 + 220 + 30 });
  assert.deepEqual(of(3), { grid: 360, width: 360, height: 60 + 100 + 30 });
  assert.deepEqual(of(2), { grid: 250, width: 250, height: 190 });
});

test('it is never narrower than its title', () => {
  assert.deepEqual(of(1), { grid: 140, width: 200, height: 190 });
  assert.equal(of(9, { header: { width: 500, height: 60 } }).width, 500);
});

test('only a folder of several pages keeps a place for the arrows and the dots', () => {
  assert.deepEqual(of(10), { grid: 360, width: 360 + 144, height: 430 + 25 });
  assert.deepEqual(of(40), of(10));
});
