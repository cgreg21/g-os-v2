import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fadeSteps } from '../dist/blur/models/edge-fade.js';
import { PLAIN_GLASS, sharedGlass } from '../dist/core/models/glass-look.js';

const screen = { x: 100, y: 50, width: 1000, height: 800 };
const STRIPS = {
  top: { ...screen, height: 40 },
  bottom: { ...screen, y: 810, height: 40 },
  left: { ...screen, width: 40 },
  right: { ...screen, x: 1060, width: 40 },
};
const value = (ramp, x, y) => Math.min(1, Math.max(0, ramp.x * x + ramp.y * y + ramp.offset));

test('each blur touches its edge of the screen, and the first one goes as far as chosen', () => {
  for (const [edge, strip] of Object.entries(STRIPS)) {
    const steps = fadeSteps(strip, edge, 30, 60);
    assert.equal(steps.length, 3);
    for (const { area } of steps) {
      if (edge === 'top') assert.equal(area.y, 50);
      if (edge === 'bottom') assert.equal(area.y + area.height, 850);
      if (edge === 'left') assert.equal(area.x, 100);
      if (edge === 'right') assert.equal(area.x + area.width, 1100);
      assert.equal(edge === 'top' || edge === 'bottom' ? area.width : area.height, edge === 'top' || edge === 'bottom' ? 1000 : 800);
    }
    const [{ area }] = steps;
    assert.equal(edge === 'top' || edge === 'bottom' ? area.height : area.width, 100, edge);
  }
});

test('each blur goes from nothing, in the screen, to all of it, at the edge', () => {
  for (const [edge, strip] of Object.entries(STRIPS)) {
    for (const { area, ramp } of fadeSteps(strip, edge, 30, 60)) {
      const [atEdge, inside] = { top: [[0, 0], [0, area.height]], bottom: [[0, area.height], [0, 0]], left: [[0, 0], [area.width, 0]], right: [[area.width, 0], [0, 0]] }[edge];
      assert.ok(value(ramp, ...atEdge) > 0.99, `${edge}: blurred at the edge`);
      assert.ok(value(ramp, ...inside) < 0.01, `${edge}: sharp on the other side`);
    }
  }
});

test('the blur is stronger and stronger, and the picture is already blurred where the next one begins', () => {
  const steps = fadeSteps(STRIPS.top, 'top', 30, 60);
  steps.slice(1).forEach((step, index) => {
    const before = steps[index];
    assert.ok(step.radius > before.radius && step.area.height < before.area.height);
    assert.ok(value(before.ramp, 0, step.area.height) > 0.4);
  });
});

test('nothing to blur makes no layer', () => {
  assert.deepEqual(fadeSteps({ ...screen, height: 0 }, 'top', 30, 0), []);
  assert.deepEqual(fadeSteps({ ...screen, height: Number.NaN }, 'top', 30, 0), []);
});

test('blurs that cover one another have the look of a single one', () => {
  const look = { tint: [10, 20, 30], strength: 0.4, brightness: 0.8, saturation: 1.25, grain: 2 };
  const { strength, brightness, saturation, tint, grain } = sharedGlass(look, 3);
  assert.ok(Math.abs(1 - (1 - strength) ** 3 - 0.4) < 1e-9);
  assert.ok(Math.abs(brightness ** 3 - 0.8) < 1e-9 && Math.abs(saturation ** 3 - 1.25) < 1e-9);
  assert.deepEqual([tint, grain], [look.tint, 2]);
  assert.deepEqual(sharedGlass(look, 1), { ...look, strength: 1 - (1 - 0.4) });
  assert.deepEqual(sharedGlass(PLAIN_GLASS, 3), PLAIN_GLASS);
  assert.equal(sharedGlass({ ...look, saturation: 0, strength: 1 }, 3).saturation, 0);
});
