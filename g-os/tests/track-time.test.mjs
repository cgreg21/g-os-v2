import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trackLength, trackTime } from '../dist/media/models/track-time.js';

test('a track has a length in seconds, a live stream has none', () => {
  assert.equal(trackLength(185_000_000), 185);
  for (const none of [undefined, 0, -1, 'x', 9223372036854775807]) assert.equal(trackLength(none), 0);
});

test('a time is written as the players do', () => {
  assert.equal(trackTime(0), '0:00');
  assert.equal(trackTime(185.9), '3:05');
  assert.equal(trackTime(3729), '1:02:09');
  assert.equal(trackTime(-3), '0:00');
});
