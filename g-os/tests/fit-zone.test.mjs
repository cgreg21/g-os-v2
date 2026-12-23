import assert from 'node:assert/strict';
import test from 'node:test';
import { changesWidth, fitZone } from '../dist/tiling/models/fit-zone.js';
import { freeCells, overlaps } from '../dist/tiling/models/tiles.js';

const zone = (x, y, width, height) => ({ x, y, width, height });
const [LEFT, RIGHT] = [zone(0, 0, 3, 2), zone(3, 0, 3, 2)];

test('a zone alone, or next to zones of its own size, stays as it is', () => {
  assert.deepEqual(fitZone(RIGHT, []), RIGHT);
  assert.deepEqual(fitZone(RIGHT, [LEFT]), RIGHT);
  assert.deepEqual(fitZone(zone(2, 0, 2, 2), [zone(0, 0, 2, 2), zone(4, 0, 2, 2)]), zone(2, 0, 2, 2));
  // Three columns can still be made: the hole is large enough for the one in the middle.
  assert.deepEqual(fitZone(zone(4, 0, 2, 2), [zone(0, 0, 2, 2)]), zone(4, 0, 2, 2));
});

test('a zone takes the room its neighbours leave', () => {
  assert.deepEqual(fitZone(RIGHT, [zone(0, 0, 3.5, 2)]), zone(3.5, 0, 2.5, 2));
  assert.deepEqual(fitZone(RIGHT, [zone(0, 0, 2.5, 2)]), zone(2.5, 0, 3.5, 2));
  assert.deepEqual(fitZone(LEFT, [zone(3.75, 0, 2.25, 2)]), zone(0, 0, 3.75, 2));
  assert.deepEqual(fitZone(RIGHT, [zone(0, 0, 2, 2)]), zone(2, 0, 4, 2));
  assert.deepEqual(fitZone(RIGHT, [zone(0, 0, 4, 2)]), zone(4, 0, 2, 2));
  assert.deepEqual(fitZone(zone(2, 0, 2, 2), [zone(0, 0, 2.5, 2), zone(4.5, 0, 1.5, 2)]), zone(2.5, 0, 2, 2));
  // Two neighbours of different widths.
  assert.deepEqual(fitZone(RIGHT, [zone(0, 0, 2.5, 1), zone(0, 1, 2.75, 1)]), zone(2.75, 0, 3.25, 2));
});

test('quarters fit both ways', () => {
  assert.deepEqual(fitZone(zone(3, 1, 3, 1), [zone(0, 0, 3.5, 2), zone(3.5, 0, 2.5, 1.25)]), zone(3.5, 1.25, 2.5, 0.75));
  assert.deepEqual(fitZone(zone(3, 0, 3, 1), [zone(0, 0, 2.5, 2), zone(2.5, 1.25, 3.5, 0.75)]), zone(2.5, 0, 3.5, 1.25));
});

test('a window that takes the place of another one covers it exactly', () => {
  assert.deepEqual(fitZone(RIGHT, [zone(0, 0, 2.5, 2), zone(2.5, 0, 3.5, 2)]), zone(2.5, 0, 3.5, 2));
  assert.deepEqual(fitZone(LEFT, [zone(0, 0, 2.5, 2), zone(2.5, 0, 3.5, 2)]), zone(0, 0, 2.5, 2));
  assert.deepEqual(fitZone(LEFT, [zone(0, 0, 3.5, 2), zone(3.5, 0, 2.5, 2)]), zone(0, 0, 3.5, 2));
});

test('a zone keeps its size when its neighbours leave too little room', () => {
  assert.deepEqual(fitZone(RIGHT, [zone(0, 0, 5, 2)]), RIGHT);
  assert.deepEqual(fitZone(RIGHT, [zone(0, 0, 6, 2)]), RIGHT);
});

test('a fitted zone never overlaps a neighbour, nor leaves the screen', () => {
  const asked = [LEFT, RIGHT, zone(0, 0, 3, 1), zone(3, 0, 3, 1), zone(0, 1, 3, 1), zone(3, 1, 3, 1), zone(0, 0, 2, 2), zone(2, 0, 2, 2), zone(4, 0, 2, 2)];
  for (let across = 0.75; across <= 5.25; across += 0.25) {
    for (let down = 0.25; down <= 1.75; down += 0.25) {
      const layout = [zone(0, 0, across, down), zone(across, 0, 6 - across, 2), zone(0, down, across, 2 - down)];
      for (let kept = 0; kept < 8; kept++) {
        const taken = layout.filter((_zone, index) => kept & 1 << index);
        for (const place of asked) {
          const fitted = fitZone(place, taken);
          assert.ok(fitted.x >= 0 && fitted.y >= 0 && fitted.x + fitted.width <= 6 && fitted.y + fitted.height <= 2);
          if (fitted.x === place.x && fitted.y === place.y && fitted.width === place.width && fitted.height === place.height) continue;
          for (const other of taken) {
            const [width, height] = [['x', 'width'], ['y', 'height']].map(([start, length]) =>
              Math.min(other[start] + other[length], place[start] + place[length]) - Math.max(other[start], place[start]));
            const replaced = width > 0 && height > 0 && width * height > other.width * other.height / 2;
            assert.ok(replaced || !overlaps(fitted, other), JSON.stringify({ place, taken, fitted }));
          }
        }
      }
    }
  }
});

test('the free part of a zone stays inside it', () => {
  assert.deepEqual(freeCells([zone(0, 0, 4, 2)], RIGHT), zone(4, 0, 2, 2));
  assert.deepEqual(freeCells([], RIGHT), RIGHT);
  assert.equal(freeCells([zone(0, 0, 5, 2)], RIGHT), null);
});

test('a repeated shortcut keeps the width it asks for', () => {
  assert.equal(changesWidth('floating', 'right'), false);
  assert.equal(changesWidth(LEFT, 'right'), false);
  assert.equal(changesWidth(LEFT, 'left'), true);
  assert.equal(changesWidth(zone(2.5, 0, 3.5, 2), 'right'), true);
  assert.equal(changesWidth(RIGHT, 'up'), false);
});
