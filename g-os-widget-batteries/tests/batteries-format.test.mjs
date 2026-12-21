import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { batteriesOf, chargeColor, percentText, isBatteryDevice } from '../dist/app/batteries-format.js';
import { parseColor } from '../dist/app/ring-colors.js';

const raw = (overrides) => ({
  path: '/org/freedesktop/UPower/devices/x', type: 2, isPresent: true, isRechargeable: true,
  percentage: 50, state: 2, model: '', nativePath: '', ...overrides,
});

test('the laptop battery is shown first, with its own name', () => {
  const list = batteriesOf([
    raw({ path: '/a', type: 17, model: 'AirPods', percentage: 90 }),
    raw({ path: '/b', type: 2, nativePath: 'BAT0', percentage: 75 }),
  ]);
  assert.deepEqual(list.map((item) => [item.name, item.kind]), [['Ordinateur', 'laptop'], ['AirPods', 'headset']]);
});

test('line power, display device, absent and non-rechargeable devices are left out', () => {
  assert.equal(isBatteryDevice(raw({ type: 1 })), false);
  assert.equal(isBatteryDevice(raw({ path: '/org/freedesktop/UPower/devices/DisplayDevice' })), false);
  assert.equal(isBatteryDevice(raw({ isPresent: false })), false);
  assert.equal(isBatteryDevice(raw({ isRechargeable: false })), false);
  assert.equal(batteriesOf([raw({ type: 1 })]).length, 0);
});

test('a Bluetooth mouse or keyboard gets its kind and an unnamed label', () => {
  const [mouse] = batteriesOf([raw({ type: 5, model: '' })]);
  assert.equal(mouse.kind, 'mouse');
  assert.equal(mouse.name, 'Souris');
});

test('percentages are clamped and rounded', () => {
  const [item] = batteriesOf([raw({ nativePath: 'BAT0', percentage: 74.6 })]);
  assert.equal(item.percentage, 75);
  assert.equal(batteriesOf([raw({ nativePath: 'BAT0', percentage: 140 })])[0].percentage, 100);
});

test('charging is read from the state and shown with a sign', () => {
  const [item] = batteriesOf([raw({ nativePath: 'BAT0', percentage: 100, state: 1 })]);
  assert.equal(item.charging, true);
  assert.equal(percentText(item), '⚡ 100 %');
});

test('the charge is orange only when low and not charging', () => {
  const low = batteriesOf([raw({ nativePath: 'BAT0', percentage: 15, state: 2 })])[0];
  const lowCharging = batteriesOf([raw({ nativePath: 'BAT0', percentage: 15, state: 1 })])[0];
  assert.equal(chargeColor(low, '#00ff00', '#ff9f1c'), '#ff9f1c');
  assert.equal(chargeColor(lowCharging, '#00ff00', '#ff9f1c'), '#00ff00');
});

test('colours parse as hex with a white fallback', () => {
  assert.deepEqual(parseColor('#000'), { red: 0, green: 0, blue: 0, alpha: 1 });
  assert.deepEqual(parseColor('nope'), { red: 1, green: 1, blue: 1, alpha: 1 });
});

test('package.json and widget.json have the same version', () => {
  const read = (name) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));
  assert.equal(read('widget.json').version, read('package.json').version);
});
