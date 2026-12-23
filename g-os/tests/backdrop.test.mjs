import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colorUnder, pictureArea, STYLE } from '../dist/wallpaper/models/backdrop.js';
import { cardColor, cardStyle, seenThrough } from '../dist/widget-system/models/card-color.js';

const monitor = { x: 100, y: 0, width: 1600, height: 900 };
const screen = { x: 0, y: 0, width: 3200, height: 900 };
const at = (style, size) => pictureArea({ size, style, monitor, screen, scale: 1 });
/** Red on the left, blue on the right. */
const pixels = { bytes: Uint8Array.from([255, 0, 0, 0, 0, 255, 0, 0]), width: 2, height: 1, channels: 3, rowstride: 8 };
const backdrop = (style, size) => ({ pixels, size, style, monitor, screen, scale: 1, color: [0, 255, 0] });

test('the picture is where the Shell draws it', () => {
  assert.deepEqual(at(STYLE.STRETCHED, { width: 10, height: 10 }), monitor);
  assert.deepEqual(at(STYLE.ZOOM, { width: 800, height: 800 }), { x: 100, y: -350, width: 1600, height: 1600 });
  assert.deepEqual(at(STYLE.SCALED, { width: 900, height: 900 }), { x: 450, y: 0, width: 900, height: 900 });
  assert.deepEqual(at(STYLE.CENTERED, { width: 600, height: 300 }), { x: 600, y: 300, width: 600, height: 300 });
  assert.deepEqual(at(STYLE.SPANNED, { width: 3200, height: 900 }), screen);
  assert.deepEqual(at(STYLE.WALLPAPER, { width: 64, height: 32 }), { x: 100, y: 0, width: 64, height: 32 });
});

test('the colour is the one of the part that is covered', () => {
  const zoom = backdrop(STYLE.ZOOM, { width: 1600, height: 900 });
  assert.deepEqual(colorUnder({ x: 150, y: 100, width: 200, height: 100 }, zoom), [255, 0, 0]);
  assert.deepEqual(colorUnder({ x: 1200, y: 100, width: 200, height: 100 }, zoom), [0, 0, 255]);
  const [red, green, blue] = colorUnder({ x: 800, y: 0, width: 200, height: 10 }, zoom);
  assert.ok(red === blue && red > 180 && green === 0, 'half and half, in linear light');
});

test('around the picture, or without one, it is the colour of the desktop', () => {
  assert.deepEqual(colorUnder({ x: 110, y: 10, width: 50, height: 50 }, backdrop(STYLE.CENTERED, { width: 200, height: 100 })), [0, 255, 0]);
  assert.deepEqual(colorUnder({ x: 110, y: 10, width: 50, height: 50 }, { ...backdrop(STYLE.NONE, { width: 1, height: 1 }), pixels: null }), [0, 255, 0]);
  assert.deepEqual(colorUnder({ x: 100 + 640, y: 0, width: 1, height: 1 }, backdrop(STYLE.WALLPAPER, { width: 64, height: 32 })), [255, 0, 0]);
});

test('the card colours what is behind it', () => {
  const accent = [10, 20, 30];
  const color = (config) => cardColor(config, accent);
  assert.deepEqual(seenThrough(color({ 'background-style': 'transparent' }), [1, 2, 3]), [1, 2, 3]);
  assert.deepEqual(seenThrough(color({ 'background-style': 'custom', 'background-color': '#ff0000' }), [1, 2, 3]), [255, 0, 0]);
  assert.deepEqual(seenThrough(color({ 'background-style': 'theme' }), [10, 20, 30]), [10, 20, 30]);
  assert.match(cardStyle(color({ 'background-style': 'theme' })), /rgba\(10, 20, 30, 0\.800\)/);
  assert.match(cardStyle(color({ 'background-style': 'custom', 'background-color': '#3978c880' })), /rgba\(57, 120, 200, 0\.502\)/);
  assert.match(cardStyle(color({ 'background-style': 'transparent' })), /rgba\(0, 0, 0, 0\.000\)/);
});
