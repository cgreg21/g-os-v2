import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ServiceHost } from '../dist/app/service.js';
import { matchesKey } from 'gnome-extension-framework/runtime';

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

test('key filters accept names, prefixes and predicates', () => {
  assert.equal(matchesKey(['show-dock'], 'show-dock'), true);
  assert.equal(matchesKey(['dock-*'], 'dock-position'), true);
  assert.equal(matchesKey(['dock-*'], 'show-dock'), false);
  assert.equal(matchesKey((key) => key.endsWith('-blur'), 'menu-blur'), true);
});
