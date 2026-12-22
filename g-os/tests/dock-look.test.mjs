import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dockBackgroundHasColor, dockBackgroundStyle } from '../dist/dock/models/dock-background.js';
import { edgeBorderStyle } from '../dist/common/models/edge-border.js';
import { wavePace, FALL_SLOWDOWN, approachIntensity } from '../dist/dock/models/magnification-wave.js';

const theme = { red: 30, green: 30, blue: 32, alpha: 200 };
const base = { radius: 28, mode: 0, border: edgeBorderStyle(true, 1, ''), showShadow: true };

test('the Dock has a hairline edge and a soft shadow when they are shown', () => {
  const css = dockBackgroundStyle(base, theme);
  assert.match(css, /border: 1px solid rgba\(255, 255, 255, 0\.14\);/);
  assert.match(css, /box-shadow: 0 10px 30px rgba\(0, 0, 0, 0\.32\);/);
  assert.match(css, /border-radius: 28px;/);
});

test('the border takes the chosen width and colour, and ignores an invalid colour', () => {
  assert.equal(edgeBorderStyle(true, 3, '#ff3b3b80'), 'border: 3px solid rgba(255, 59, 59, 0.502);');
  assert.equal(edgeBorderStyle(true, 2, 'red'), 'border: 2px solid rgba(255, 255, 255, 0.14);');
});

test('hiding the edge or the shadow removes them', () => {
  const css = dockBackgroundStyle({ ...base, border: edgeBorderStyle(false, 1, ''), showShadow: false }, theme);
  assert.match(css, / border: none;/);
  assert.match(css, /-st-shadow: none; box-shadow: none;/);
});

test('the theme and custom modes keep their colour, the transparent mode has none', () => {
  assert.match(dockBackgroundStyle(base, theme), /background-color: rgba\(30, 30, 32, 0\.78/);
  assert.match(dockBackgroundStyle({ ...base, mode: 2 }, theme), /background-color: rgba\(30, 30, 32, 0\.78/);
  assert.match(dockBackgroundStyle({ ...base, mode: 1 }, theme), /background-color: transparent;/);
});

test('a blurred Dock keeps its colour under the blur, and only the transparent mode cannot be blurred', () => {
  assert.match(dockBackgroundStyle({ ...base, blur: true }, theme), /background-color: rgba\(30, 30, 32, 0\.72\);/);
  assert.equal(dockBackgroundHasColor(1, theme), false);
  assert.equal(dockBackgroundHasColor(0, theme), true);
  assert.equal(dockBackgroundHasColor(2, theme), true);
});

test('the wave falls back more slowly than it rises', () => {
  assert.equal(wavePace(true, 180), 180);
  assert.equal(wavePace(false, 180), 180 * FALL_SLOWDOWN);
  assert.ok(FALL_SLOWDOWN > 1);
  // After the same time, a wave that is falling is still higher than one that is rising from rest.
  const rising = approachIntensity(0, 1, 90, wavePace(true, 180));
  const falling = approachIntensity(1, 0, 90, wavePace(false, 180));
  assert.ok(falling > 1 - rising, `falling ${falling} should lag rising ${rising}`);
});
