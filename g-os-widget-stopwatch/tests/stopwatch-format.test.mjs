import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lapRows, stopwatchElapsed, stopwatchRingValue, withLap } from '../dist/app/stopwatch-format.js';

const format = (milliseconds) => `${Math.floor(milliseconds / 1000)} s`;

test('the elapsed time adds the time since the last start while running', () => {
  assert.equal(stopwatchElapsed({ elapsed: 5000, running: true, startedAt: 10_000 }, 13_000), 8000);
  assert.equal(stopwatchElapsed({ elapsed: 5000, running: false, startedAt: 10_000 }, 13_000), 5000);
  assert.equal(stopwatchElapsed({}, 13_000), 0);
});

test('the ring turns once a minute', () => {
  assert.equal(stopwatchRingValue(30_000), 50);
  assert.equal(stopwatchRingValue(60_000), 0);
});

test('the widget shows the last three laps, numbered from the count of all laps', () => {
  const rows = lapRows([1000, 3000, 6000, 10000], 4, format);
  assert.deepEqual(rows.map(({ name, time, total }) => [name, time, total]),
    [['Tour 4', '4 s', '10 s'], ['Tour 3', '3 s', '6 s'], ['Tour 2', '2 s', '3 s']]);
  assert.deepEqual(lapRows([1000], 1, format)[0], { key: 1, name: 'Tour 1', time: '1 s', total: '1 s' });
  assert.equal(lapRows([], undefined, format).length, 0);
});

test('a new lap keeps the last five times and counts every lap', () => {
  const laps = [1, 2, 3, 4, 5];
  const next = withLap({ laps, lapCount: 5 }, 6);
  assert.deepEqual(next.laps, [2, 3, 4, 5, 6]);
  assert.equal(next.lapCount, 6);
});
