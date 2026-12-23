import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INVALID_TIMEZONE, skyIcon, worldClockCompact, worldClockFormats, worldClockTitle } from '../dist/app/world-clock-format.js';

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

test('the title and the compact view use the city, or a generic name', () => {
  assert.equal(worldClockTitle('Tokyo'), 'Tokyo');
  assert.equal(worldClockTitle(''), 'Horloge mondiale');
  const texts = (city) => { const { title, detail, name } = worldClockCompact(city, '21:00', 21, 'line'); return [title, detail, name]; };
  assert.deepEqual(texts('Tokyo'), ['21:00', 'Tokyo', 'Tokyo — 21:00']);
  assert.deepEqual(texts(''), ['21:00', 'Monde', 'Monde — 21:00']);
  // No room for the half of the day in the square format.
  assert.equal(worldClockCompact('Tokyo', '9:00 PM', 21, 'square').pictures[0].text, '9:00');
});

test('the sun is up from the morning to the evening', () => {
  assert.equal(skyIcon(12), 'weather-clear-symbolic');
  assert.equal(skyIcon(23), 'weather-clear-night-symbolic');
  assert.equal(skyIcon(3), 'weather-clear-night-symbolic');
});
