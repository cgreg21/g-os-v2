import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ServiceHost } from '../dist/app/service.js';
import { TaskScheduler, matchesKey } from 'gnome-extension-framework/runtime';
import { linkedAreas, overlap } from '../dist/core/models/backdrop-areas.js';

test('services start in order, stop in reverse, and a failure does not stop the others', () => {
  const events = [];
  const errors = [];
  const service = (name, fail) => () => ({
    start() { if (fail === 'start') throw new Error(name); events.push(`start ${name}`); },
    stop() { events.push(`stop ${name}`); if (fail === 'stop') throw new Error(name); },
  });
  const host = new ServiceHost([['a', service('a')], ['b', service('b', 'start')], ['c', service('c', 'stop')]], (error) => errors.push(error));
  host.start();
  assert.deepEqual(host.running, ['a', 'c']);
  host.stop();
  assert.deepEqual(events, ['start a', 'start c', 'stop c', 'stop a']);
  assert.deepEqual(errors.map(({ service, phase }) => `${service} ${phase}`), ['b start', 'c stop']);
});

test('keyed tasks keep the latest request and never run after destroy', () => {
  const sources = new Map();
  let next = 1;
  const backend = {
    timeout: (_delay, callback) => { sources.set(next, callback); return next++; },
    idle: (callback) => { sources.set(next, callback); return next++; },
    remove: (id) => sources.delete(id),
  };
  const tasks = new TaskScheduler(backend);
  const runs = [];
  tasks.idle('dock', () => runs.push('first'));
  tasks.idle('dock', () => runs.push('second'));
  tasks.timeout('panel', 10, () => runs.push('panel'));
  for (const [id, callback] of [...sources]) { sources.delete(id); callback(); }
  assert.deepEqual(runs, ['second', 'panel']);
  tasks.idle('dock', () => runs.push('late'));
  tasks.destroy();
  assert.equal(sources.size, 0);
});

test('key filters accept names, prefixes and predicates', () => {
  assert.equal(matchesKey(['show-dock'], 'show-dock'), true);
  assert.equal(matchesKey(['dock-*'], 'dock-position'), true);
  assert.equal(matchesKey(['dock-*'], 'show-dock'), false);
  assert.equal(matchesKey((key) => key.endsWith('-blur'), 'menu-blur'), true);
});

test('a changed blur redraws every blur linked to it by an overlap, and no other', () => {
  const areas = new Map([
    ['dock', { x: 0, y: 0, width: 10, height: 10 }], ['menu', { x: 8, y: 0, width: 10, height: 10 }],
    ['widget', { x: 16, y: 0, width: 10, height: 10 }], ['panel', { x: 100, y: 0, width: 10, height: 10 }],
  ]);
  assert.deepEqual([...linkedAreas(areas, (key) => key === 'dock').keys()], ['dock', 'menu', 'widget']);
  assert.deepEqual([...linkedAreas(areas, (key) => key === 'panel').keys()], ['panel']);
  assert.equal(linkedAreas(areas, () => false).size, 0);
});

test('a window belongs to the screen that shows most of it', () => {
  const window = { x: -14, y: 20, width: 1308, height: 707 };
  assert.equal(overlap(window, { x: 0, y: 0, width: 1280, height: 800 }), 1280 * 707);
  assert.equal(overlap(window, { x: 1280, y: 0, width: 1920, height: 1080 }), 14 * 707);
  assert.equal(overlap(window, { x: 0, y: 900, width: 100, height: 100 }), 0);
});
