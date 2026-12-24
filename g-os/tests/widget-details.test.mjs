import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rateText } from '../dist/core/models/rate.js';
import { gaugeTone } from '../dist/panel/models/gauge-tone.js';
import { groupApplication } from '../dist/widget-details/models/app-usage.js';
import { applicationRows, batteryRows, diskRows, durationText, networkRows, processorName, systemRows, temperatureRows } from '../dist/widget-details/models/detail-rows.js';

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
  assert.deepEqual(rows.map(({ key, shape, value, level }) => [key, shape, value, level]), [['cpu', 'gauge', '12 %', 12], ['memory', 'gauge', '25 %', 25],
    ['disk', 'gauge', '75 %', 75], ['processor', 'line', '', null], ['system', 'line', '', null]]);
  assert.deepEqual(rows.map(({ detail }) => detail),
    ['56 °C', '4,0 Gio utilisés', '100,0 Gio libres', '4 cœurs · Charge 0,88', 'GNOME 51.2\nAllumé depuis 1 h 05 min']);
  assert.equal(rows[3].label, 'Intel N150');
  const first = systemRows({ ...facts, cpu: null, temperature: null, disk: null, swapUsed: GIB });
  assert.deepEqual(first.map(({ key }) => key), ['cpu', 'memory', 'processor', 'system']);
  assert.equal(first[0].value, '…');
  assert.match(first[3].detail, /1,0 Gio de mémoire sur le disque/);
});

test('only the hottest sensor is told, or why there is none', () => {
  assert.equal(temperatureRows([{ value: 41.2 }, { value: 56.4 }], '')[0].value, '56 °C');
  assert.equal(temperatureRows([], 'Illisible')[0].detail, 'Illisible');
  assert.deepEqual(temperatureRows([], ''), []);
});

test('what runs out warns when it is low, what fills up when it is nearly full', () => {
  assert.deepEqual([80, 30, 15].map((level) => gaugeTone(level, 'low')), ['normal', 'warning', 'alert']);
  assert.deepEqual([70, 86, 93].map((level) => gaugeTone(level, 'high')), ['normal', 'warning', 'alert']);
  assert.deepEqual([gaugeTone(3, 'never'), gaugeTone(null, 'low')], ['normal', 'none']);
});

const battery = (changes) => ({ path: '/BAT0', kind: 2, model: 'SR', powersComputer: true, present: true, percentage: 59, state: 2,
  timeToEmpty: 16200, timeToFull: 0, rate: 3.8, health: 96, ...changes });

test('each battery has its line, the computer first', () => {
  const mouse = battery({ path: '/mouse', kind: 5, model: 'MX Master', powersComputer: false, percentage: 80, state: 0, timeToEmpty: 0, rate: 0, health: 0 });
  assert.deepEqual([batteryRows([battery()])[0].warns, batteryRows([battery({ state: 1 })])[0].warns], ['low', 'never']);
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
  assert.deepEqual(rows.slice(1).map(({ value }) => value), ['2,0 Kio/s', '…']);
  assert.equal(networkRows([], null)[0].label, 'Hors ligne');
});

test('a control group names its application', () => {
  assert.equal(groupApplication('app-gnome-org.gnome.Nautilus-1234.scope'), 'org.gnome.Nautilus');
  assert.equal(groupApplication('app-flatpak-com.visualstudio.code-21803824.scope'), 'com.visualstudio.code');
  assert.equal(groupApplication('app-gnome-google\\x2dchrome-99.scope'), 'google-chrome');
  assert.equal(groupApplication('app-org.gnome.Calendar-12.scope'), 'org.gnome.Calendar');
  assert.equal(groupApplication('app-gnome-firefox@5f3c.service'), 'firefox');
  assert.equal(groupApplication('app-org.gnome.Software@autostart.service'), 'org.gnome.Software');
  assert.equal(groupApplication('dbus-:1.2-org.gnome.Maps@0.service'), 'org.gnome.Maps');
  for (const other of ['dconf.service', 'flatpak-session-helper.service', 'vte-spawn-91acb164-178f.scope', 'app-gnome\\x2dsession\\x2dmanager.slice'])
    assert.equal(groupApplication(other), null, other);
});

test('the applications that use the most come first, on the processor or in the memory', () => {
  const app = (id, cpu, memory) => ({ id: `${id}.desktop`, name: id, cpu, memory });
  const apps = [app('a', 0, GIB / 10), app('b', 40, GIB / 10), app('c', 0, 4 * GIB), app('d', 2, GIB), app('e', 0, 0)];
  assert.deepEqual(applicationRows(apps, 8 * GIB).map(({ label, value, detail, icon }) => [label, value, detail, icon]), [
    ['c', '0 %', '4,0 Gio de mémoire', 'c.desktop'], ['b', '40 %', '102,4 Mio de mémoire', 'b.desktop'],
    ['d', '2 %', '1,0 Gio de mémoire', 'd.desktop'], ['a', '0 %', '102,4 Mio de mémoire', 'a.desktop'],
  ]);
  assert.equal(applicationRows([app('a', null, GIB)], 8 * GIB)[0].value, '…');
  assert.deepEqual(applicationRows([], 0), []);
});

test('each disk that tells its capacity has its line', () => {
  const disk = { key: 'home', icon: 'drive-harddisk-symbolic', name: 'Ordinateur', free: 100 * GIB, total: 400 * GIB };
  const rows = diskRows([disk, { ...disk, key: 'usb', name: 'Clé', free: 0 }, { ...disk, key: 'share', total: 0 }]);
  assert.deepEqual(rows.map(({ label, value, level, detail }) => [label, value, level, detail]), [
    ['Ordinateur', '75 %', 75, '100,0 Gio libres sur 400,0 Gio'], ['Clé', '100 %', 100, '0 o libres sur 400,0 Gio'],
  ]);
  assert.equal(diskRows([])[0].label, 'Aucun disque');
});

test('a rate has three digits at most and French units', () => {
  assert.deepEqual([0, 805, 1000, 12 * 1024, 999.6 * 1024, 3 * 1024 ** 3].map(rateText),
    ['0 o/s', '805 o/s', '1,0 Kio/s', '12 Kio/s', '1,0 Mio/s', '3,0 Gio/s']);
});
