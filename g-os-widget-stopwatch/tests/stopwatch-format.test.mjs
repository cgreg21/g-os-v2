import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lapRows, ringSize, stopwatchCompact, stopwatchElapsed, stopwatchRingValue, withLap } from '../dist/app/stopwatch-format.js';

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

test('the bar and the Dock show the time, the lap and the buttons', () => {
  const actions = { toggle: () => {}, lap: () => {}, reset: () => {} };
  const compact = (state, time, format) => stopwatchCompact(state, time, '00:30', format, actions);
  const enabled = ({ controls }) => controls.map((control) => control.enabled ?? true);
  const running = compact({ running: true, lapCount: 2 }, 30_000, 'large');
  assert.deepEqual([running.title, running.detail, running.pictures[0].ring, enabled(running)], ['00:30', 'Tour 3', 50, [true, true, true]]);
  assert.equal(compact({}, 30_000, 'large').detail, 'En pause');
  const fresh = compact({}, 0, 'large');
  assert.deepEqual([fresh.detail, enabled(fresh)], ['Chronomètre', [true, false, false]]);
  assert.deepEqual([compact({}, 0, 'line').pictures, compact({}, 0, 'line').detail], [[], '']);
  assert.equal(compact({}, 30_000, 'square').pictures[0].text, '00:30');
});

test('the ring leaves room for the buttons and the laps', () => {
  assert.equal(ringSize(224, 224), 84);
  assert.equal(ringSize(2000, 2000), 200);
});
