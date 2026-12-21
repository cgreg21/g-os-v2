import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isFirefoxPipWindow } from '../dist/core/models/pip-window.js';

test('Firefox Picture-in-Picture windows are recognized in English and French', () => {
  assert.equal(isFirefoxPipWindow('firefox', 'Picture-in-Picture'), true);
  assert.equal(isFirefoxPipWindow('Firefox', 'Image dans l’image'), true);
  assert.equal(isFirefoxPipWindow('org.mozilla.firefox', 'Picture-in-Picture'), true);
  assert.equal(isFirefoxPipWindow('org.mozilla.firefox', 'Incrustation vidéo'), true);
});

test('other windows are not raised', () => {
  assert.equal(isFirefoxPipWindow('firefox', 'Mozilla Firefox'), false);
  assert.equal(isFirefoxPipWindow('firefox', 'Picture-in-Picture - video.mp4'), false);
  assert.equal(isFirefoxPipWindow('chromium', 'Picture-in-Picture'), false);
  assert.equal(isFirefoxPipWindow(null, undefined), false);
});

test('the corner radius never exceeds half the smallest side', async () => {
  const { pipCornerRadius } = await import('../dist/core/models/pip-window.js');
  assert.equal(pipCornerRadius(12, 400, 300), 12);
  assert.equal(pipCornerRadius(32, 40, 300), 20);
  assert.equal(pipCornerRadius(-4, 400, 300), 0);
  assert.equal(pipCornerRadius(Number.NaN, 400, 300), 0);
});

test('the shadow strength is a percentage clamped to 0 to 100', async () => {
  const { pipShadowStyle } = await import('../dist/core/models/pip-window.js');
  assert.match(pipShadowStyle(45, 12), /border-radius: 12px;.*rgba\(0, 0, 0, 0\.45\)/);
  assert.match(pipShadowStyle(250, 0), /rgba\(0, 0, 0, 1\.00\)/);
  assert.match(pipShadowStyle(-5, 0), /rgba\(0, 0, 0, 0\.00\)/);
});

test('a PiP window goes to the chosen corner of the work area, with a margin', async () => {
  const { pipCornerPosition } = await import('../dist/core/models/pip-window.js');
  const area = { x: 0, y: 32, width: 1920, height: 1048 };
  const size = { width: 400, height: 225 };
  assert.deepEqual(pipCornerPosition('top-left', area, size), { x: 16, y: 48 });
  assert.deepEqual(pipCornerPosition('top-right', area, size), { x: 1504, y: 48 });
  assert.deepEqual(pipCornerPosition('bottom-left', area, size), { x: 16, y: 839 });
  assert.deepEqual(pipCornerPosition('bottom-right', area, size), { x: 1504, y: 839 });
  assert.equal(pipCornerPosition('none', area, size), null);
});

test('the corner positions follow the monitor, not the primary one', async () => {
  const { pipCornerPosition } = await import('../dist/core/models/pip-window.js');
  const second = { x: 1920, y: 0, width: 1280, height: 1024 };
  assert.deepEqual(pipCornerPosition('bottom-right', second, { width: 320, height: 180 }), { x: 2864, y: 828 });
});
