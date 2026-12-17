import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DATE_PATTERN, timePattern } from '../dist/app/clock-format.js';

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
