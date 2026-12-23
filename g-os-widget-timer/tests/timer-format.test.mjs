import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ownRemaining, ringSize, timerCompact, timerTitle, sharedLeft, sharedTotal, timerView } from '../dist/app/timer-format.js';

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

test('the bar and the Dock show what is left, and what can be done', () => {
  const done = [];
  const actions = { toggle: () => done.push('toggle'), reset: () => done.push('reset') };
  const compact = (view, format) => timerCompact({ text: '03:16', ring: 60, running: true, finished: false, ...view }, new Date(2026, 11, 24, 0, 15), format, actions);
  const running = compact({}, 'large');
  assert.deepEqual([running.title, running.detail, running.controls[0].name], ['03:16', 'Fin à 00:15', 'Mettre en pause']);
  running.controls.forEach(({ run }) => run());
  assert.deepEqual(done, ['toggle', 'reset']);
  assert.equal(compact({ running: false }, 'large').detail, 'En pause');
  const fresh = compact({ running: false, ring: 100 }, 'large');
  assert.deepEqual([fresh.detail, fresh.controls.map(({ enabled }) => enabled ?? true)], ['Minuteur', [true, false]]);
  assert.deepEqual([compact({}, 'line').pictures, compact({}, 'line').detail], [[], '']);
  assert.equal(compact({}, 'square').pictures[0].text, '03:16');
  // Once finished, the text is a word: the icon takes its place.
  assert.equal(compact({ finished: true, running: false }, 'square').pictures[0].icon, 'alarm-symbolic');
});

test('the ring leaves room for the title and the buttons', () => {
  assert.equal(ringSize(224, 192), 96);
  assert.equal(ringSize(2000, 2000), 200);
  assert.equal(ringSize(100, 100), 72);
});
