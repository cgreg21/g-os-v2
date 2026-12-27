import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hides, livingMap, shownZones, STILL } from '../dist/wallpaper/models/living-picture.js';

/** A dark picture where `color(x, y)` may give something else, from parts of the picture. */
function picture(color, width = 320, height = 200) {
  const bytes = new Uint8Array(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) bytes.set(color(x / width, y / height) ?? [24, 25, 28], (y * width + x) * 3);
  return { bytes, width, height, channels: 3, rowstride: width * 3 };
}
const inside = (zone, x, y) => x >= zone.x && x < zone.x + zone.width && y >= zone.y && y < zone.y + zone.height;
const flame = (x, y) => x > 0.6 && x < 0.9 && y > 0.2 && y < 0.5 ? [220, 30, 30 + Math.round(60 * Math.sin(x * 200))] : null;

test('only the vivid part moves', () => {
  const map = livingMap(picture(flame));
  const moves = (x, y) => map.bytes[(Math.floor(y * map.height) * map.width + Math.floor(x * map.width)) * 4 + 2] / 255;
  assert.ok(moves(0.75, 0.35) > 0.8 && moves(0.2, 0.8) === 0 && moves(0.3, 0.3) === 0);
  assert.ok(map.zones.length === 1 && inside(map.zones[0], 0.75, 0.35) && !inside(map.zones[0], 0.3, 0.3));
  assert.ok(map.zones[0].width * map.zones[0].height < 0.25, 'the rest of the screen is not drawn again');
});

test('a few vivid leaves move on a grey ink, not the ink', () => {
  const ink = (x, y) => x > 0.45 && x < 0.55 && y > 0.45 && y < 0.55 ? [210, 20, 25] : Array(3).fill(Math.round(60 + 150 * x));
  const map = livingMap(picture(ink));
  assert.ok(map.color[0] > 180 && map.color[1] < 60, `${map.color}`);
  assert.ok(map.zones.length > 0 && map.zones.every((zone) => zone.x > 0.35 && zone.x + zone.width < 0.65));
});

test('every point that moves is in one zone and only one', () => {
  const spots = (x, y) => (Math.floor(x * 9) * 7 + Math.floor(y * 7) * 5) % 4 === 0 ? [30, 60, 230] : null;
  const map = livingMap(picture(spots));
  assert.ok(map.zones.length <= 20);
  for (let point = 0; point < map.width * map.height; point++) {
    if (map.bytes[point * 4 + 2] / 255 <= STILL + 0.01) continue;
    const [x, y] = [(point % map.width + 0.5) / map.width, (Math.floor(point / map.width) + 0.5) / map.height];
    assert.equal(map.zones.filter((zone) => inside(zone, x, y)).length, 1, `${x} ${y}`);
  }
});

test('a plain picture stays still, and a vivid one does not move as a whole', () => {
  assert.deepEqual(livingMap(picture(() => null)).zones, []);
  assert.deepEqual(livingMap(picture(() => [200, 20, 20])).zones, []);
  const sky = livingMap(picture((x, y) => [20, 60, Math.round(90 + 160 * y * x)]));
  const moving = sky.bytes.filter((value, index) => index % 4 === 2 && value > 128).length;
  assert.ok(moving <= 0.4 * sky.width * sky.height, `${moving / sky.width / sky.height}`);
});

test('the flow follows the strokes, upwards', () => {
  const stripes = livingMap(picture((x) => [Math.round(140 + 100 * Math.sin(x * 120)), 20, 20]));
  const point = (Math.floor(stripes.height / 2) * stripes.width + Math.floor(stripes.width / 2)) * 4;
  assert.ok(stripes.bytes[point + 1] < 40, 'up');
  assert.ok(Math.abs(stripes.bytes[point] - 128) < 20, 'and not aside');
});

test('a screen shows the zones where its picture is, cut at its edges', () => {
  const zones = [{ x: 0, y: 0, width: 0.5, height: 0.5 }, { x: 0.9, y: 0.9, width: 0.1, height: 0.1 }];
  const [first, ...others] = shownZones(zones, { x: -100, y: 0, width: 1200, height: 600 }, { width: 1000, height: 540 });
  assert.deepEqual(first.place, { x: 0, y: 0, width: 500, height: 300 });
  assert.ok(Math.abs(first.part.x - 100 / 1200) < 1e-9 && Math.abs(first.part.width - 500 / 1200) < 1e-9);
  assert.equal(others.length, 1 - 1, 'what is out of the screen is not drawn');
});

test('a window hides the wallpaper when it fills the work area', () => {
  const workArea = { x: 0, y: 40, width: 1000, height: 560 };
  assert.ok(hides({ x: 0, y: 40, width: 1000, height: 560 }, workArea) && hides({ x: 0, y: 0, width: 1000, height: 600 }, workArea));
  assert.ok(!hides({ x: 0, y: 40, width: 500, height: 560 }, workArea) && !hides({ x: 2000, y: 40, width: 1000, height: 560 }, workArea));
});
