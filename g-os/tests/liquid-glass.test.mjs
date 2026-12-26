import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lens } from '../dist/core/models/liquid-glass.js';
import { glassLook, sharedGlass } from '../dist/core/models/glass-look.js';

const liquid = { strength: 0.5, width: 20, shine: 0.6 };
const none = { left: false, top: false, right: false, bottom: false };

test('the rim follows the surface', () => {
  assert.deepEqual(lens(liquid, 400, 100, none),
    { lens_left: 0, lens_top: 0, lens_right: 400, lens_bottom: 100, lens_rim: 20, lens_bend: 20, lens_shine: 0.6 });
});

test('in a thin surface, the rim and the bend stop at its middle', () => {
  const { lens_rim: rim, lens_bend: bend } = lens({ ...liquid, strength: 1, width: 40 }, 1500, 32, none);
  assert.equal(rim, 16);
  assert.equal(bend, 16);
});

test('a side on the edge of the screen has no rim', () => {
  const box = lens(liquid, 400, 100, { left: true, top: true, right: true, bottom: false });
  assert.ok(box.lens_left <= -20 && box.lens_top <= -20 && box.lens_right >= 420);
  assert.equal(box.lens_bottom, 100);
});

test('an empty surface does not divide by zero', () => {
  assert.ok(lens(liquid, 0, 0, none).lens_rim > 0);
});

test('the look keeps the rim it is given, and none without it', () => {
  const percent = { strength: 25, brightness: 100, saturation: 100, grain: 100 };
  assert.equal(glassLook(percent, null).liquid, null);
  assert.equal(glassLook(percent, null, liquid).liquid, liquid);
  assert.equal(sharedGlass(glassLook(percent, null, liquid), 3).liquid, liquid);
});
