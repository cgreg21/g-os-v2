import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INVALID_TIMEZONE, worldClockFormats, worldClockTitle, worldClockTopText } from '../dist/app/world-clock-format.js';

test('an unknown time zone has no formats', () => {
  assert.equal(worldClockFormats('Mars/Olympus', false), null);
  assert.equal(INVALID_TIMEZONE, 'Fuseau invalide');
});

test('the time follows the chosen time zone', () => {
  const formats = worldClockFormats('Europe/Paris', false);
  assert.ok(formats);
  const noon = new Date(Date.UTC(2026, 0, 15, 12, 0));
  assert.equal(formats.time.format(noon), '13:00');
});

test('the title and the top bar text use the city, or a generic name', () => {
  assert.equal(worldClockTitle('Tokyo'), 'Tokyo');
  assert.equal(worldClockTitle(''), 'Horloge mondiale');
  assert.equal(worldClockTopText('Tokyo', '21:00'), 'Tokyo 21:00');
  assert.equal(worldClockTopText('', '21:00'), 'Monde 21:00');
});
