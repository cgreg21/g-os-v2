import assert from 'node:assert/strict';
import test from 'node:test';
import { nextPicture, wallpaperPeriod } from '../src/wallpaper/models/wallpaper-rotation.ts';

test('the wallpaper changes with the quarter of an hour, the hour, the day or the week', () => {
  const at = (...date) => [0, 1, 2, 3].map((interval) => wallpaperPeriod(new Date(...date), interval));
  assert.deepEqual(at(2026, 11, 23, 9, 44), ['2026-12-23 09:30', '2026-12-23 09h', '2026-12-23', 'week 2026-12-21']);
  assert.equal(wallpaperPeriod(new Date(2026, 11, 27, 23, 59), 3), 'week 2026-12-21', 'Sunday ends the week');
  assert.equal(wallpaperPeriod(new Date(2026, 11, 28), 3), 'week 2026-12-28');
  assert.equal(wallpaperPeriod(new Date(2027, 0, 1), 3), 'week 2026-12-28', 'a week can span two years');
});

test('the next picture follows the names, numbers included, and starts again after the last', () => {
  const pictures = ['10.jpg', '2.jpg', '1.jpg'];
  assert.equal(nextPicture(pictures, '1.jpg', false), '2.jpg');
  assert.equal(nextPicture(pictures, '2.jpg', false), '10.jpg');
  assert.equal(nextPicture(pictures, '10.jpg', false), '1.jpg');
  assert.equal(nextPicture(pictures, 'gone.jpg', false), '1.jpg');
});

test('a shuffled picture is never the current one', () => {
  assert.equal(nextPicture(['a', 'b', 'c'], 'b', true, () => 0), 'a');
  assert.equal(nextPicture(['a', 'b', 'c'], 'b', true, () => 0.99), 'c');
  assert.equal(nextPicture(['a'], 'a', true), null);
  assert.equal(nextPicture([], '', false), null);
});
