import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batteryRows, durationText, networkRows, processorName, systemRows } from '../dist/widget-details/models/detail-rows.js';

const GIB = 1024 ** 3;

test('a duration is short to read', () => {
  assert.equal(durationText(35 * 60), '35 min');
  assert.equal(durationText(65 * 60), '1 h 05 min');
  assert.equal(durationText(53 * 3600), '2 j 5 h');
  assert.equal(durationText(0), '0 min');
});

test('the name of the processor loses its marks and its speed', () => {
  assert.equal(processorName('model name\t: Intel(R) N150\n'), 'Intel N150');
  assert.equal(processorName('model name\t: 12th Gen Intel(R) Core(TM) i5-1240P CPU @ 1.70GHz\n'), 'Intel Core i5-1240P');
  assert.equal(processorName('Hardware\t: other\n'), '');
});

test('the system tells its processor, its memory, its disk and its versions', () => {
  const facts = { processor: 'Intel N150', cores: 4, system: 'Fedora Linux 45', versions: 'GNOME 51.2', cpu: 12, load: 0.875, temperature: 56,
    memoryUsed: 4 * GIB, memoryTotal: 16 * GIB, swapUsed: 0, uptime: 3900, disk: { free: 100 * GIB, total: 400 * GIB } };
  const rows = systemRows(facts);
  assert.deepEqual(rows.map(({ key, value, level }) => [key, value, level]),
    [['cpu', '12 %', 12], ['memory', '25 %', 25], ['disk', '75 %', 75], ['system', '', null]]);
  assert.equal(rows[0].detail, 'Intel N150 · 4 cœurs\n56 °C · Charge 0,88');
  assert.equal(rows[1].detail, '4,0 Gio sur 16,0 Gio');
  assert.equal(rows[3].detail, 'GNOME 51.2\nAllumé depuis 1 h 05 min');
  const first = systemRows({ ...facts, cpu: null, temperature: null, disk: null, swapUsed: GIB });
  assert.deepEqual(first.map(({ key }) => key), ['cpu', 'memory', 'system']);
  assert.equal(first[0].value, '…');
  assert.match(first[1].detail, /1,0 Gio d’échange/);
});

const battery = (changes) => ({ path: '/BAT0', kind: 2, model: 'SR', powersComputer: true, present: true, percentage: 59, state: 2,
  timeToEmpty: 16200, timeToFull: 0, rate: 3.8, health: 96, ...changes });

test('each battery has its line, the computer first', () => {
  const mouse = battery({ path: '/mouse', kind: 5, model: 'MX Master', powersComputer: false, percentage: 80, state: 0, timeToEmpty: 0, rate: 0, health: 0 });
  const rows = batteryRows([mouse, battery(), battery({ path: '/org/DisplayDevice' }), battery({ path: '/ADP1', kind: 1 }), battery({ path: '/gone', present: false })]);
  assert.deepEqual(rows.map(({ label, value, level, detail }) => [label, value, level, detail]), [
    ['Ordinateur', '59 %', 59, 'Sur batterie · encore 4 h 30 min\n3,8 W · Santé 96 %'],
    ['MX Master', '80 %', 80, 'Souris'],
  ]);
  assert.match(batteryRows([battery({ state: 1, timeToFull: 3600 })])[0].detail, /En charge · pleine dans 1 h 00 min/);
  assert.equal(batteryRows([battery({ powersComputer: false, kind: 6, model: ' ' })])[0].label, 'Clavier');
  assert.equal(batteryRows([])[0].label, 'Aucune batterie');
});

test('the network tells its connections and its traffic, not the ones of the virtual machines', () => {
  const wifi = { key: 'a', name: 'Maison', type: '802-11-wireless', interface: 'wlan0', address: '192.168.1.2', strength: 70 };
  const rows = networkRows([wifi, { ...wifi, key: 'b', type: 'bridge' }], { received: GIB, sent: 0, down: 2048, up: null });
  assert.deepEqual(rows.map(({ key }) => key), ['a', 'down', 'up']);
  assert.equal(rows[0].detail, 'Wi-Fi · wlan0\n192.168.1.2');
  assert.deepEqual(rows.slice(1).map(({ value }) => value), ['2.0 KB/s', '…']);
  assert.equal(networkRows([], null)[0].label, 'Hors ligne');
});
