import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DATE_PATTERN, clockShowsDate, clockTexts, timePattern } from '../dist/app/clock-format.js';

test('time patterns follow the format setting', () => {
  assert.equal(timePattern('24 h'), '%H:%M');
  assert.equal(timePattern('12 h'), '%I:%M %p');
  assert.equal(timePattern('Systeme'), undefined);
  assert.match(DATE_PATTERN, /%d/);
});

test('every format choice of widget.json is handled', () => {
  const manifest = JSON.parse(readFileSync(new URL('../widget.json', import.meta.url), 'utf8'));
  const field = manifest.configuration.find((item) => item.key === 'format');
  assert.deepEqual(field.choices, ['Systeme', '24 h', '12 h']);
});

test('package.json and widget.json have the same version', () => {
  const read = (name) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));
  assert.equal(read('widget.json').version, read('package.json').version);
});

test('clockTexts uses the format pattern, or the system clock text for the system format', () => {
  const now = { format: (pattern) => `[${pattern}]` };
  assert.deepEqual(clockTexts(now, '24 h', 'sys'), { time: '[%H:%M]', date: `[${DATE_PATTERN}]` });
  assert.deepEqual(clockTexts(now, 'Systeme', 'sys'), { time: 'sys', date: `[${DATE_PATTERN}]` });
});

test('the date is shown on the desktop only', () => {
  assert.equal(clockShowsDate(true, 'desktop'), true);
  assert.equal(clockShowsDate(true, 'dock'), false);
  assert.equal(clockShowsDate(false, 'desktop'), false);
});

