import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formatRate, ratesBetween, textStyle } from '../dist/app/network-format.js';
import { readTrafficCounters } from '../dist/app/traffic-counters.js';

const counters = (rx, tx, interfaces = 'wlan0') => ({ rx, tx, interfaces });

test('rates are the byte difference per second between two samples', () => {
  assert.deepEqual(ratesBetween(counters(1000, 500), counters(3000, 900), 2), { down: 1000, up: 200 });
});

test('no rate without a baseline, or when the interfaces changed or a counter reset', () => {
  assert.equal(ratesBetween(null, counters(1, 1), 2), null);
  assert.equal(ratesBetween(counters(1, 1), counters(2, 2), 0), null);
  assert.equal(ratesBetween(counters(1000, 500, 'wlan0'), counters(2000, 900, 'eth0'), 2), null);
  assert.equal(ratesBetween(counters(1000, 500), counters(10, 900), 2), null);
});

test('rates are formatted in B/s, KB/s or MB/s', () => {
  assert.equal(formatRate(512), '512 B/s');
  assert.equal(formatRate(12 * 1024 + 300), '12.3 KB/s');
  assert.equal(formatRate(4.5 * 1024 * 1024), '4.5 MB/s');
});

test('the counters sum the active interfaces and skip the loopback', () => {
  const files = {
    '/proc/net/dev': [
      'Inter-|   Receive',
      ' face |bytes',
      '    lo: 1000 1 0 0 0 0 0 0 2000 1 0 0 0 0 0 0',
      'wlp0s20f3: 500 1 0 0 0 0 0 0 300 1 0 0 0 0 0 0',
      'virbr0: 900 1 0 0 0 0 0 0 900 1 0 0 0 0 0 0',
    ].join('\n'),
    '/sys/class/net/wlp0s20f3/operstate': 'up\n',
    '/sys/class/net/virbr0/operstate': 'up\n',
  };
  const reader = {
    file_get_contents(path) {
      if (!(path in files)) return [false, new Uint8Array()];
      return [true, new TextEncoder().encode(files[path])];
    },
  };
  assert.deepEqual(readTrafficCounters(reader), { rx: 500, tx: 300, interfaces: 'wlp0s20f3' });
});

test('no counters when no interface is up', () => {
  const reader = { file_get_contents: () => [false, new Uint8Array()] };
  assert.equal(readTrafficCounters(reader), null);
});

test('textStyle keeps the decimals of a fitted size, never above it', () => {
  assert.match(textStyle(26, '#fff', true), /^font-size: 26px;/);
  assert.match(textStyle(23.579, '#fff', true), /^font-size: 23\.57px;/);
});

test('package.json and widget.json have the same version', () => {
  const read = (name) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));
  assert.equal(read('widget.json').version, read('package.json').version);
});
