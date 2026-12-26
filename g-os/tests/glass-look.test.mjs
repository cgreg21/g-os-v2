import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { glassLook, PLAIN_GLASS } from '../dist/core/models/glass-look.js';
import { mainColor } from '../src/common/models/accents.ts';

const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const find = (value, key) => (value && typeof value === 'object' ? value[key] ?? Object.values(value).map((one) => find(one, key)).find(Boolean) : undefined);
const setting = (key) => find(config, key).default;

test('without any change, a blur is the one of GNOME', () => {
  const percent = Object.fromEntries(['brightness', 'saturation', 'grain'].map((name) => [name, setting(`glass-${name}`)]));
  assert.equal(setting('glass-tint'), 0);
  assert.deepEqual(glassLook({ ...percent, strength: setting('glass-tint-strength') }, null), PLAIN_GLASS);
});

test('the tint has the chosen strength, and none while its colour is unknown', () => {
  const percent = { strength: 40, brightness: 80, saturation: 0, grain: 500 };
  assert.deepEqual(glassLook(percent, [10, 20, 30]), { tint: [10, 20, 30], strength: 0.4, brightness: 0.8, saturation: 0, grain: 5, liquid: null });
  assert.equal(glassLook(percent, null).strength, 0);
  assert.equal(glassLook({ ...percent, strength: 300 }, [0, 0, 0]).strength, 1);
});

/** A picture of 100 pixels, with so many of each colour. */
const picture = (...parts) => {
  const bytes = parts.flatMap(([hex, count]) => Array.from({ length: count }, () => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)))).flat();
  return { bytes: Uint8Array.from(bytes), width: 10, height: 10, channels: 3, rowstride: 30 };
};

test('the main colour of a wallpaper is the one that is seen first', () => {
  const [red, green, blue] = mainColor(picture(['#f0e6d2', 80], ['#b01820', 20]));
  assert.ok(red > 160 && green < 60 && blue < 60, `red ink on beige paper: ${[red, green, blue]}`);
  assert.deepEqual(mainColor(picture(['#404040', 50], ['#808080', 50])), [96, 96, 96]);
  assert.deepEqual(mainColor(picture(['#1040c0', 100])), [16, 64, 192]);
});
