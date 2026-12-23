import assert from 'node:assert/strict';
import test from 'node:test';
import { inPeriod, readTime, timeText } from '../src/common/models/day-time.ts';

// The 23rd of December 2026 is a Wednesday.
const at = (day, hours, minutes = 0) => new Date(2026, 11, day, hours, minutes);

test('a time is written and read', () => {
  assert.deepEqual([0, 450, 1439].map(timeText), ['00:00', '07:30', '23:59']);
  assert.deepEqual(['7:30', '07h30', ' 7h ', '7', '23:59'].map(readTime), [450, 450, 420, 420, 1439]);
  assert.deepEqual(['', '24:00', '7:60', 'midi', '7:30:10'].map(readTime), [null, null, null, null, null]);
});

test('a period starts and stops, even past midnight', () => {
  assert.deepEqual([[8, 59], [9, 0], [11, 59], [12, 0]].map(([h, m]) => inPeriod(at(23, h, m), 540, 720)), [false, true, true, false]);
  assert.deepEqual([[19, 59], [20, 0], [0, 0], [6, 59], [7, 0]].map(([h, m]) => inPeriod(at(23, h, m), 1200, 420)), [false, true, true, true, false]);
  assert.equal(inPeriod(at(23, 9), 540, 540), false, 'an empty period');
});

test('the week ends on Friday, and its last night on Saturday morning', () => {
  assert.equal(inPeriod(at(25, 10), 540, 720, true), true);
  assert.equal(inPeriod(at(26, 10), 540, 720, true), false);
  assert.equal(inPeriod(at(26, 1), 1320, 120, true), true, 'the night of Friday');
  assert.equal(inPeriod(at(28, 1), 1320, 120, true), false, 'the night of Sunday');
  assert.equal(inPeriod(at(27, 23), 1320, 120, true), false);
});
