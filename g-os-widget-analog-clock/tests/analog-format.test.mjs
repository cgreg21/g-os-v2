import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { faceRadius, handAngles, parseColor } from '../dist/app/analog-format.js';
import { over } from '../dist/app/dial.js';
import { edgeDistance, moonOutline, moonPhase, pointAt, turn } from '../dist/app/dial-geometry.js';
import { FACES } from '../dist/app/faces/index.js';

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

const near = (actual, expected, margin) => assert.ok(Math.abs(actual - expected) < margin, `${actual} != ${expected}`);

test('the edge is a circle, or a square with round corners', () => {
  close(edgeDistance(false, 1.2, 0.1), 0.9);
  close(edgeDistance(true, 0), 1);
  close(edgeDistance(true, Math.PI / 2, 0.2), 0.8);
  // The middle of a corner: on the quarter of a circle of radius 0.42 around (0.58, 0.58).
  close(edgeDistance(true, Math.PI / 4), 0.58 * Math.SQRT2 + 0.42);
  // One turn without a jump.
  for (let step = 0; step < 720; step++) near(edgeDistance(true, turn(step, 720)), edgeDistance(true, turn(step + 1, 720)), 0.02);
});

test('angles turn clockwise from 12 o’clock on a canvas whose y goes down', () => {
  const [x, y] = pointAt(turn(3, 12), 2);
  close(x, 2);
  close(y, 0);
  close(pointAt(0, 1)[1], -1);
});

test('the moon has the phase of the almanac', () => {
  near(moonPhase(new Date('2024-01-25T17:54:00Z')), 0.5, 0.02);
  near(Math.abs(moonPhase(new Date('2024-04-08T18:21:00Z')) - 0.5), 0.5, 0.02);
});

test('the lit part of the moon is a disc when it is full, its right half at the first quarter, nothing when it is new', () => {
  const across = (phase) => moonOutline(phase).filter(([, y]) => Math.abs(y) < 1e-9).map(([x]) => Math.round(x * 100) / 100 + 0).sort((a, b) => a - b);
  assert.deepEqual(across(0.5), [-1, 1]);
  assert.deepEqual(across(0.25), [0, 1]);
  assert.deepEqual(across(0.75), [-1, 0]);
  assert.deepEqual(across(0), [1, 1]);
});

test('every face of the options is drawn, with its picture', () => {
  const { configuration } = JSON.parse(readFileSync(new URL('../widget.json', import.meta.url), 'utf8'));
  const face = configuration.find(({ key }) => key === 'face');
  assert.deepEqual(face.choices, Object.keys(FACES));
  assert.equal(face.labels.length, face.choices.length);
  for (const picture of face.pictures) assert.ok(existsSync(new URL(`../${picture}`, import.meta.url)), picture);
});

test('what is written over a colour can be read', () => {
  assert.equal(over(parseColor('#ffffff')).red < 0.2, true);
  assert.equal(over(parseColor('#1c1e22')).red, 1);
});
