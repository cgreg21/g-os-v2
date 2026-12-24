import assert from 'node:assert/strict';
import test from 'node:test';
import { insertionAt, orderWith, readUriList } from '../src/dock/models/dock-drop.ts';

test('a list of addresses is read without its comments and its empty lines', () => {
  assert.deepEqual(readUriList('# trois\r\nfile:///a%20b\r\n\r\nfile:///c\nsftp://hote/d\r\n'), ['file:///a%20b', 'file:///c', 'sftp://hote/d']);
  assert.deepEqual(readUriList(''), []);
});

test('the place is the closest one between two items, marked in the middle of their gap', () => {
  const slots = [{ start: 100, size: 40 }, { start: 150, size: 40 }, { start: 200, size: 80 }];
  assert.deepEqual(insertionAt(slots, 90), { index: 0, at: 100 });
  assert.deepEqual(insertionAt(slots, 119), { index: 0, at: 100 });
  assert.deepEqual(insertionAt(slots, 121), { index: 1, at: 145 });
  assert.deepEqual(insertionAt(slots, 200), { index: 2, at: 195 });
  assert.deepEqual(insertionAt(slots, 241), { index: 3, at: 280 });
  assert.deepEqual(insertionAt([], 50), { index: 0, at: 50 });
});

test('what is added goes before the item shown there, and leaves the place it had', () => {
  assert.deepEqual(orderWith([], ['a', 'b'], ['x'], 1), ['a', 'x', 'b']);
  assert.deepEqual(orderWith(['a', 'cachee', 'b'], ['a', 'b', 'c'], ['x', 'y'], 2), ['a', 'cachee', 'b', 'x', 'y', 'c']);
  assert.deepEqual(orderWith(['x', 'a', 'b'], ['a', 'b'], ['x'], 2), ['a', 'b', 'x']);
});
