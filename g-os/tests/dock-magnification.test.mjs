import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DockMagnification } from '../dist/dock/models/dock-magnification.js';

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
  const actors = [actor(0), actor(50), actor(100)];
  const bounds = { x: 0, y: 0, width: 150, height: 50 };
  const magnification = new DockMagnification(
    { requestFrame: request('frame'), requestPoll: request('poll'), now: () => now, pointer: () => pointer },
    { items: () => actors.map((item) => ({ actor: item, fixed: false })), surfaceChanged() {}, itemsChanged() {},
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
  asked.frame = 0;
  asked.poll = 0;
  run(10);
  assert.deepEqual(asked, { frame: 0, poll: 10 });

  pointer = [500, 500];
  run(200);
  assert.equal(next, null);
  assert.deepEqual(actors.map((item) => item.scale), [1, 1, 1]);
});
