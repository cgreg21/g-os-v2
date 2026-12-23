import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { curves, formatRate, networkCompact, networkSizes, OFFLINE, ratesBetween, textStyle, withRates } from '../dist/app/network-format.js';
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

test('rates have three digits at most', () => {
  const rates = { 0: '0 o/s', 512: '512 o/s', 999.4: '999 o/s', 1000: '1,0 Kio/s', 10189: '10 Kio/s', [12.3 * 1024]: '12 Kio/s',
    [999.6 * 1024]: '1,0 Mio/s', [4.5 * 1024 * 1024]: '4,5 Mio/s', [2 * 1024 ** 3]: '2,0 Gio/s' };
  for (const [bytes, text] of Object.entries(rates)) assert.equal(formatRate(Number(bytes)), text);
});

test('the curves keep 32 rates on one scale, and an idle network stays low', () => {
  let history = [];
  for (let index = 0; index < 40; index += 1) history = withRates(history, { down: 200 * 1024, up: 50 * 1024 });
  assert.equal(history.length, 32);
  assert.deepEqual([curves(history).down[0], curves(history).up[0]], [100, 25]);
  assert.ok(curves([{ down: 1024, up: 0 }]).down[0] <= 2);
  assert.deepEqual(curves([]), { down: [], up: [] });
});

test('a card has curves when there is room for them', () => {
  assert.equal(networkSizes(160, 96, 2, 26), null);
  assert.equal(networkSizes(128, 96, 1, 26), null);
  for (const [width, height, columns] of [[256, 160, 2], [320, 224, 2], [192, 128, 1], [288, 160, 2]]) {
    const { column, text, curve } = networkSizes(width, height, columns, 26);
    assert.ok(column * columns + 16 * (columns - 1) + 28 <= width);
    assert.ok(text * 6.6 <= column && curve >= 24 && curve + text * 1.4 + 56 <= height);
  }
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

test('the bar and the Dock show both rates, or why there are none', () => {
  const rates = { down: 3 * 1024 * 1024, up: 2048 };
  const line = networkCompact(rates, '', '#fff', 'line');
  assert.deepEqual([line.title, line.detail, line.pictures], [`↓ ${formatRate(rates.down)}`, `↑ ${formatRate(rates.up)}`, []]);
  // The same width for every rate, so that the bar does not move.
  assert.ok(line.textWidth > 0);
  assert.match(networkCompact(rates, '', '#fff', 'square').pictures[0].text, /^↓[\d,]+M\n↑[\d,]+K$/);
  assert.equal(networkCompact({ down: 0, up: 0 }, '', '#fff', 'square').pictures[0].text.includes('undefined'), false);
  const offline = networkCompact(null, OFFLINE, '#fff', 'large');
  assert.deepEqual([offline.title, offline.pictures[0].icon], [OFFLINE, 'network-offline-symbolic']);
});
