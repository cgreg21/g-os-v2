import { test } from 'node:test';
import assert from 'node:assert/strict';
import { themeDeclaresTranslucency, windowBlurWanted } from '../dist/blur/services/window-blur-policy.js';

test('a theme declares translucency only with an alpha strictly between 0 and 1', () => {
  assert.equal(themeDeclaresTranslucency(0.4), true);
  assert.equal(themeDeclaresTranslucency(0.99), true);
  assert.equal(themeDeclaresTranslucency(null), false, 'no rule: nothing declared');
  assert.equal(themeDeclaresTranslucency(0), false, 'transparent is not a declaration');
  assert.equal(themeDeclaresTranslucency(1), false, 'opaque is not a declaration');
});

test('the explicit window-blur key always wins', () => {
  assert.equal(windowBlurWanted(true, false, null), true);
  assert.equal(windowBlurWanted(true, true, 1), true);
});

test('a translucent theme enables blur when following the theme', () => {
  assert.equal(windowBlurWanted(false, true, 0.4), true);
});

test('a translucent theme does not enable blur when following is off', () => {
  assert.equal(windowBlurWanted(false, false, 0.4), false);
});

test('a theme without the probe rule never enables blur by itself', () => {
  assert.equal(windowBlurWanted(false, true, null), false);
  assert.equal(windowBlurWanted(false, true, 1), false);
});
