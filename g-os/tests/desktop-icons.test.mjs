import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyDesktopMount, desktopIconGridPosition, desktopIconLayoutKey } from '../dist/desktop-icons/models/layout.js';

test('the layout key names the monitor by its connector', () => {
  assert.equal(desktopIconLayoutKey({ connector: 'DP-1', index: 0 }, 'home'), 'DP-1|home');
  assert.equal(desktopIconLayoutKey({ index: 2 }, 'home'), 'monitor-2|home');
});

test('icons do not overlap and avoid occupied cells', () => {
  const area = { width: 640, height: 480 };
  const first = desktopIconGridPosition(0, area, 64, null, 1, 0, 64, 32);
  const second = desktopIconGridPosition(1, area, 64, null, 1, 0, 64, 32);
  assert.notDeepEqual(first, second);
  const avoided = desktopIconGridPosition(0, area, 64, null, 1, 0, 64, 32, [{ ...first, width: 64, height: 64 }]);
  assert.notDeepEqual(avoided, first);
});

test('network and removable mounts are told apart', () => {
  assert.equal(classifyDesktopMount('smb://server/share'), 'network');
  assert.equal(classifyDesktopMount('file:///media/usb', true), 'removable');
});
