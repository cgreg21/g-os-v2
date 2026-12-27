import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DockMagnification } from '../dist/dock/models/dock-magnification.js';
import { computeMagnificationWave, widgetZoom } from '../dist/dock/models/magnification-wave.js';

test('a still pointer polls the Dock instead of asking for frames, and leaving it flattens the icons', () => {
  let now = 0;
  let pointer = [75, 10];
  let next = null;
  const asked = { frame: 0, poll: 0 };
  const request = (kind) => (callback) => {
    asked[kind] += 1;
    next = callback;
    return () => { next = null; };
  };
  const actor = (x) => ({ x, y: 0, width: 50, height: 50, translation_x: 0, translation_y: 0, scale: 1,
    set_scale(value) { this.scale = value; } });
  const actors = [actor(0), actor(50), actor(100), actor(400)];
  const changed = new Set();
  const bounds = { x: 0, y: 0, width: 150, height: 50 };
  const magnification = new DockMagnification(
    { requestFrame: request('frame'), requestPoll: request('poll'), now: () => now, pointer: () => pointer },
    { items: () => actors, surfaceChanged() {}, itemsChanged: (items) => items.forEach((item) => changed.add(item)),
      layout: () => ({ bounds, surface: bounds, origin: [0, 0], amplitude: 1, reach: 100, duration: 100, allowed: true }) },
    false);
  const run = (count) => {
    for (let index = 0; index < count && next; index += 1) {
      const callback = next;
      next = null;
      now += 16;
      callback();
    }
  };
  magnification.refresh();
  run(60);
  assert.equal(magnification.intensity, 1);
  assert.ok(actors[1].scale > 1.5);
  assert.equal(changed.size, 4);
  changed.clear();
  pointer = [80, 10];
  run(1);
  assert.ok(changed.has(actors[1]) && !changed.has(actors[3]));
  run(1);
  asked.frame = 0;
  asked.poll = 0;
  run(10);
  assert.deepEqual(asked, { frame: 0, poll: 10 });

  pointer = [500, 500];
  run(200);
  assert.equal(next, null);
  assert.deepEqual(actors.map((item) => item.scale), [1, 1, 1, 1]);
});

test('a widget is magnified with the icons, which never overlap it', () => {
  const items = [{ start: 0, size: 50 }, { start: 60, size: 150 }, { start: 220, size: 50 }];
  for (let pointer = 0; pointer <= 270; pointer += 5) {
    const { scales, shifts } = computeMagnificationWave({ items, pointer, amplitude: 1, reach: 150, surfaceStart: 0, surfaceEnd: 270 });
    const edges = items.map(({ start, size }, index) => {
      const middle = start + size / 2 + shifts[index];
      return [middle - size * scales[index] / 2, middle + size * scales[index] / 2];
    });
    assert.ok(edges[0][1] < edges[1][0] && edges[1][1] < edges[2][0], `${pointer}`);
    if (pointer >= 60 && pointer <= 210) assert.ok(scales[1] > 1.3, `${pointer}: ${scales[1]}`);
  }
});

test('a widget is drawn at least as large as it is shown, and at its own size at rest', () => {
  assert.deepEqual([1, 1.2, 2, 2.1, 3.5, 4].map(widgetZoom), [1, 2, 2, 3, 4, 4]);
});
