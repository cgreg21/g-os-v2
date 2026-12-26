import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glideBetween, glideLeft, sameRest } from '../dist/dock/models/dock-glide.js';

const rest = (start, names, size = 60) => ({ position: 0, start, end: start + names.length * size,
  items: new Map(names.map((name, index) => [name, { start: start + index * size, size }])) });

test('an item added in the middle of the Dock moves the others from where they were', () => {
  const glide = glideBetween(rest(100, ['a', 'b']), rest(70, ['a', 'new', 'b']));
  assert.deepEqual([glide.items.get('a').offset, glide.items.get('b').offset], [30, -30]);
  assert.equal(glide.items.get('new').added, true);
  assert.deepEqual([glide.start, glide.end], [30, -30]);
});

test('another size starts from the former one', () => {
  const { offset, scale } = glideBetween(rest(100, ['a', 'b'], 50), rest(90, ['a', 'b'], 60)).items.get('a');
  assert.equal(scale, 50 / 60);
  assert.equal(offset, 125 - 120);
});

test('a glide that starts before the end of another one goes on from what is seen', () => {
  const first = glideBetween(rest(100, ['a']), rest(70, ['a', 'b']));
  const second = glideBetween(rest(70, ['a', 'b']), rest(40, ['a', 'b', 'c']), first, 0.5);
  // Seen at 70 + 30 / 2.
  assert.equal(second.items.get('a').offset, 85 - 40);
  assert.equal(second.start, 85 - 40);
});

test('the same places need no glide, and a glide ends exactly there', () => {
  assert.equal(sameRest(rest(100, ['a', 'b']), rest(100.2, ['a', 'b'])), true);
  assert.equal(sameRest(rest(100, ['a', 'b']), rest(100, ['a', 'c'])), false);
  assert.equal(sameRest(rest(100, ['a']), rest(100, ['a', 'b'])), false);
  assert.deepEqual([glideLeft(0), glideLeft(1), glideLeft(2)], [1, 0, 0]);
});
