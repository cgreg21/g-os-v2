import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextEvent } from '../dist/panel/models/next-event.js';

const now = new Date(2026, 11, 24, 10, 0);
const at = (minutes, summary, length = 60) => ({ date: new Date(now.getTime() + minutes * 60_000), end: new Date(now.getTime() + (minutes + length) * 60_000), summary });

test('the next event is the first to come, whatever the order of the calendar', () => {
  assert.equal(nextEvent([at(120, 'b'), at(30, 'a')], now).title, 'a');
  assert.equal(nextEvent([], now), null);
});

test('an event that has just begun still counts, one that is well under way does not', () => {
  assert.equal(nextEvent([at(-4, 'now'), at(60, 'later')], now).title, 'now');
  assert.equal(nextEvent([at(-20, 'past'), at(60, 'later')], now).title, 'later');
});

test('events of a whole day and of another day are left out', () => {
  assert.equal(nextEvent([at(60, 'holiday', 24 * 60), at(25 * 60, 'tomorrow')], now), null);
});
