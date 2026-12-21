import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canvasAngle, faceRadius, handAngles, parseColor } from '../dist/app/analog-format.js';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);

test('at 3:00:00 the hour hand points to 3 and the minute and second hands to 12', () => {
  const angles = handAngles({ hours: 3, minutes: 0, seconds: 0 });
  close(angles.hour, Math.PI / 2);
  close(angles.minute, 0);
  close(angles.second, 0);
});

test('the hour hand moves with the minutes and the hour is read modulo 12', () => {
  close(handAngles({ hours: 15, minutes: 0, seconds: 0 }).hour, Math.PI / 2);
  close(handAngles({ hours: 0, minutes: 30, seconds: 0 }).hour, Math.PI / 12);
  close(handAngles({ hours: 12, minutes: 0, seconds: 30 }).minute, Math.PI / 60);
});

test('canvas angles start at 3 o’clock and run clockwise on a y-down canvas', () => {
  close(canvasAngle(0), -Math.PI / 2);
  close(canvasAngle(Math.PI / 2), 0);
});

test('colours parse as 3, 6 or 8 digit hex, with white as the fallback', () => {
  assert.deepEqual(parseColor('#ff0000'), { red: 1, green: 0, blue: 0, alpha: 1 });
  const short = parseColor('#f00');
  assert.equal(short.red, 1);
  assert.equal(short.green, 0);
  assert.equal(parseColor('#00000080').alpha, 128 / 255);
  assert.deepEqual(parseColor('nope'), { red: 1, green: 1, blue: 1, alpha: 1 });
});

test('the face fills the smaller side with a margin', () => {
  assert.equal(faceRadius(200, 100), 48);
  assert.equal(faceRadius(1, 1), 1);
});

test('package.json and widget.json have the same version', () => {
  const read = (name) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));
  assert.equal(read('widget.json').version, read('package.json').version);
});
