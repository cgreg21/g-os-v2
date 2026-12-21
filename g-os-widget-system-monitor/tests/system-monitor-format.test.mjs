import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activityText, cpuText, HISTORY_LENGTH, memoryText, monitorTopText, pushHistory } from '../dist/app/system-monitor-format.js';

const bytes = (value) => `${value} o`;
const duration = (milliseconds) => `${milliseconds} ms`;

test('the texts show the processor, the memory and the activity', () => {
  assert.equal(cpuText(42), 'CPU 42 %');
  assert.equal(monitorTopText(42, 1024, bytes), 'CPU 42 %  ·  RAM 1024 o');
  assert.equal(memoryText(1, 2, bytes), 'RAM 1 o / 2 o');
  assert.equal(activityText(0.5, 2, duration), 'Charge 0.50  |  Actif 2000 ms');
});

test('the history keeps the last values only', () => {
  const full = Array.from({ length: HISTORY_LENGTH }, (_v, i) => i);
  const next = pushHistory(full, 99);
  assert.equal(next.length, HISTORY_LENGTH);
  assert.equal(next.at(-1), 99);
  assert.deepEqual(pushHistory([], 5), [5]);
});
