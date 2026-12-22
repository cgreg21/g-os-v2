import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dockScale, levelHeight, memoryUsage, monitorSizes } from '../dist/app/monitor-layout.js';

test('the filled part of a bar follows the level and stays in the bar', () => {
  assert.equal(levelHeight(0, 200), 0);
  assert.equal(levelHeight(42, 200), 84);
  assert.equal(levelHeight(100, 200), 200);
  assert.equal(levelHeight(130, 200), 200);
  assert.equal(levelHeight(-5, 200), 0);
});

test('the memory in use is a share of its total', () => {
  assert.equal(memoryUsage(4, 16), 25);
  assert.equal(memoryUsage(4, 0), 0);
});

test('a Dock widget fills the icon size, never more', () => {
  for (const iconSize of [32, 40, 48, 56, 64, 96]) {
    const room = Math.max(40, iconSize) - 8;
    const wide = monitorSizes('dock', dockScale(iconSize));
    const tile = monitorSizes('tile', dockScale(iconSize));
    assert.equal(wide.barHeight, room);
    assert.ok(wide.icon <= room);
    const height = tile.icon + tile.gap + tile.barHeight;
    assert.ok(height <= room && height >= room - 2, `${height} / ${room}`);
    assert.ok(tile.icon * 2 + tile.spacing <= room);
  }
});

test('the sizes follow the scale and never vanish', () => {
  assert.equal(monitorSizes('desktop', 1).barHeight, 200);
  assert.equal(monitorSizes('desktop', 0.5).barHeight, 100);
  assert.ok(Object.values(monitorSizes('topbar', 0.01)).every((size) => size === 1));
});
