import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cpuLabel, diskLine, memoryLine, temperatureLine, topbarText,
} from '../dist/app/system-dashboard-format.js';

const bytes = (value) => `${value} o`;
const stats = { memoryUsed: 1, memoryTotal: 2, temperatures: [{ name: 'cpu', value: 45.25 }] };

test('the processor reads as a placeholder until the first reading', () => {
  assert.equal(cpuLabel(null), 'CPU …');
  assert.equal(cpuLabel(12), 'CPU 12 %');
  assert.equal(topbarText(null, stats, bytes), 'CPU …  ·  RAM 1 o / 2 o');
  assert.equal(memoryLine(stats, bytes), 'Mémoire 1 o / 2 o');
});

test('the temperature is the hottest sensor, and says why it is missing', () => {
  assert.equal(temperatureLine(stats), '45.3 °C (cpu)');
  const sensors = [...stats.temperatures, { name: 'disque', value: 51 }];
  assert.equal(temperatureLine({ ...stats, temperatures: sensors }), 'Max. 51.0 °C (disque)');
  assert.equal(temperatureLine({ ...stats, sensorError: 'droits insuffisants' }), '45.3 °C (cpu) · Sondes : droits insuffisants');
  assert.equal(temperatureLine({ ...stats, temperatures: [] }), 'Aucune sonde thermique disponible');
});

test('the disk line gives the free and the total space', () => {
  assert.equal(diskLine(3, 10, bytes), 'Stockage 3 o libres / 10 o');
});
