import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glassRadius, lens, letterLens } from '../dist/core/models/liquid-glass.js';
import { glassLook, sharedGlass } from '../dist/core/models/glass-look.js';

const liquid = { strength: 0.5, width: 20, shine: 0.6, blur: 0.25 };
const none = { left: false, top: false, right: false, bottom: false };

test('the rim follows the surface', () => {
  assert.deepEqual(lens(liquid, 400, 100, none, 5),
    { lens_left: 0, lens_top: 0, lens_right: 400, lens_bottom: 100, lens_rim: 20, lens_bend: 20, lens_shine: 0.6, lens_soft: 2 });
});

test('in a thin surface, the rim and the bend stop at its middle', () => {
  const { lens_rim: rim, lens_bend: bend } = lens({ ...liquid, strength: 1, width: 40 }, 1500, 32, none, 5);
  assert.equal(rim, 16);
  assert.equal(bend, 16);
});

test('a side on the edge of the screen has no rim', () => {
  const box = lens(liquid, 400, 100, { left: true, top: true, right: true, bottom: false }, 5);
  assert.ok(box.lens_left <= -20 && box.lens_top <= -20 && box.lens_right >= 420);
  assert.equal(box.lens_bottom, 100);
});

test('an empty surface does not divide by zero', () => {
  assert.ok(lens(liquid, 0, 0, none, 5).lens_rim > 0);
});

test('the look keeps the rim it is given, and none without it', () => {
  const percent = { strength: 25, brightness: 100, saturation: 100, grain: 100 };
  assert.equal(glassLook(percent, null).liquid, null);
  assert.equal(glassLook(percent, null, liquid).liquid, liquid);
  assert.equal(sharedGlass(glassLook(percent, null, liquid), 3).liquid, liquid);
});

test('a liquid glass keeps a part of the blur, and a flat one all of it', () => {
  assert.equal(glassRadius(20, liquid, 32), 5);
  assert.equal(glassRadius(20, null, 32), 20);
  assert.equal(glassRadius(2, liquid, 32), 1, 'never sharper than a pixel');
  assert.equal(glassRadius(0, liquid, 900), 0, 'a surface without blur gets none');
});

test('a large surface keeps more blur, for its texts', () => {
  const [menu, window] = [glassRadius(20, liquid, 230), glassRadius(20, liquid, 460)];
  assert.ok(menu > 5 && menu < window, `${menu}`);
  assert.equal(window, 10);
  assert.equal(glassRadius(20, liquid, 2000), 10, 'up to a point');
  assert.equal(glassRadius(20, { ...liquid, blur: 0.8 }, 900), 20, 'and never more than a flat glass');
});

test('the rim is as soft as the centre allows, and never very soft', () => {
  assert.equal(lens(liquid, 400, 100, none, 1).lens_soft, 0.4);
  assert.equal(lens(liquid, 400, 100, none, 60).lens_soft, 3);
});

test('the rim of a letter follows its size, and never the one of the surfaces', () => {
  assert.deepEqual(letterLens(liquid, 200, 5), { lens_rim: 6, lens_bend: 6, lens_shine: 0.6, lens_soft: 2 });
  assert.equal(letterLens(liquid, 1000, 5).lens_rim, 20);
  assert.equal(letterLens(liquid, 4, 5).lens_rim, 0.5);
});
