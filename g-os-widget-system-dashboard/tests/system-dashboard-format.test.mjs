import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dashboardCompact, dashboardSizes, diskGauge, emptyGauge, memoryGauge, processorGauge, shortBytes, temperature, withValue,
} from '../dist/app/system-dashboard-format.js';

const bytes = (value) => `${value.toFixed(1)} Gio`;
const stats = { memoryUsed: 4.5, memoryTotal: 9, load: 1.25, temperatures: [{ name: 'cpu', value: 45.25 }] };

test('the processor awaits its second reading', () => {
  assert.deepEqual(processorGauge(null, stats), { name: 'Processeur', level: 0, text: '…', detail: 'Charge 1,3' });
  assert.deepEqual(processorGauge(12, stats), { name: 'Processeur', level: 12, text: '12 %', detail: 'Charge 1,3' });
});

test('the memory tells what is used, the disk what is free', () => {
  assert.deepEqual(memoryGauge(stats, bytes), { name: 'Mémoire', level: 50, text: '50 %', detail: '4,5 Gio' });
  assert.deepEqual(diskGauge(310.2, 474.5, bytes), { name: 'Disque', level: 35, text: '35 %', detail: '310 Gio libres' });
  assert.equal(shortBytes(99.6, bytes), '100 Gio');
  assert.equal(shortBytes(512, (value) => `${value} o`), '512 o');
  assert.equal(emptyGauge('Disque', '—').text, '—');
});

test('the temperature is the one of the hottest sensor', () => {
  assert.deepEqual(temperature(stats.temperatures), { text: '45 °C', hot: false });
  assert.deepEqual(temperature([...stats.temperatures, { name: 'x', value: 85 }]), { text: '85 °C', hot: true });
  assert.equal(temperature([]).text, '');
});

test('the curve keeps its last values, and skips a missing one', () => {
  const values = Array.from({ length: 40 }, (_v, index) => index).reduce(withValue, []);
  assert.equal(values.length, 32);
  assert.equal(values.at(-1), 39);
  assert.equal(withValue(values, null), values);
});

test('the rings and the curve fit in the card', () => {
  for (const [width, height] of [[240, 192], [288, 224], [320, 224], [480, 320]]) {
    const { column, ring, curveHeight } = dashboardSizes(width, height);
    assert.ok(ring <= column && column * 3 <= width - 30, `${width}`);
    assert.ok(ring + curveHeight + 40 + 20 + 30 <= height, `${height}`);
  }
  assert.equal(dashboardSizes(240, 192).curveHeight, 42);
});

test('the bar has the processor and the memory, the Dock a ring for each', () => {
  const icons = { cpu: 'cpu', ram: 'ram' };
  const [memory, disk] = [memoryGauge(stats, bytes), diskGauge(40, 474, bytes)];
  const view = (format, cpu = 12) => dashboardCompact(processorGauge(cpu, stats), memory, disk, icons, format);
  assert.deepEqual(view('line').pictures, [{ gicon: 'cpu', text: '12 %' }, { gicon: 'ram', text: '50 %' }]);
  assert.deepEqual(view('square').pictures, [{ ring: 12, text: '12 %' }]);
  assert.deepEqual(view('large').pictures.map(({ ring, alert }) => [ring, alert ?? false]), [[12, false], [50, false], [92, true]]);
  assert.equal(view('line').name, 'Processeur 12 % · Mémoire 50 % · Disque 92 %');
  // What is not known yet is not told.
  assert.equal(view('line', null).name, 'Mémoire 50 % · Disque 92 %');
});
