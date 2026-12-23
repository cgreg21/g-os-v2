import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ownRemaining, timerTitle, sharedLeft, sharedTotal, timerView } from '../dist/app/timer-format.js';

const format = (milliseconds) => `${Math.floor(milliseconds / 1000)} s`;

test('a running timer counts down to its deadline', () => {
  assert.equal(ownRemaining({ running: true, deadline: 10_000 }, 4_000, 60_000), 6_000);
  assert.equal(ownRemaining({ running: true, deadline: 10_000 }, 12_000, 60_000), 0);
});

test('a stopped timer keeps its remaining time, or the full duration', () => {
  assert.equal(ownRemaining({ running: false, remaining: 30_000 }, 0, 60_000), 30_000);
  assert.equal(ownRemaining({}, 0, 60_000), 60_000);
});

test('the shared timer shows the full duration until it starts', () => {
  const idle = { running: false, paused: false, finished: false, seconds: 0, durationSeconds: 300 };
  assert.equal(sharedLeft(idle, 60_000), 60_000);
  assert.equal(sharedLeft({ ...idle, paused: true, seconds: 120 }, 60_000), 120_000);
  assert.equal(sharedTotal(idle, 60_000), 300_000);
  assert.equal(sharedTotal({ ...idle, durationSeconds: 0 }, 60_000), 60_000);
});

test('a finished timer reads Terminé', () => {
  const view = timerView(0, 60_000, false, true, format);
  assert.equal(view.text, 'Terminé');
});

test('the ring is the share of the duration left', () => {
  const view = timerView(30_000, 60_000, true, false, format);
  assert.equal(view.ring, 50);
  assert.equal(view.text, '30 s');
  assert.equal(timerView(10, 0, false, false, format).ring, 0);
});

test('the title tells when a running timer ends', () => {
  assert.equal(timerTitle(true, new Date(2026, 11, 23, 9, 5)), 'Minuteur · fin à 09:05');
  assert.equal(timerTitle(false, new Date()), 'Minuteur');
});
