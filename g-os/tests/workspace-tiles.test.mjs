import { test } from 'node:test';
import assert from 'node:assert/strict';
import { windowShare, workspaceTiles } from '../dist/panel/models/workspace-tiles.js';

const screen = { x: 1920, y: 0, width: 1000, height: 500 };

test('a window is told in shares of its screen, without what goes past the edges', () => {
  assert.deepEqual(windowShare({ x: 2170, y: 125, width: 500, height: 250 }, screen), { x: 0.25, y: 0.25, width: 0.5, height: 0.5 });
  assert.deepEqual(windowShare({ x: 1420, y: -50, width: 1000, height: 800 }, screen), { x: 0, y: 0, width: 0.5, height: 1 });
  assert.equal(windowShare({ x: 0, y: 0, width: 1920, height: 500 }, screen), null);
});

test('a workspace has its name, else its number, and the one in use is lit', () => {
  const tiles = workspaceTiles([{ name: 'Travail', icon: 'mail-symbolic' }], 3, 1);
  assert.deepEqual(tiles.map(({ label, active, accessibleName }) => [label, active, accessibleName]),
    [['Travail', false, 'Travail'], ['2', true, 'Espace 2'], ['3', false, 'Espace 3']]);
  assert.deepEqual(tiles.map(({ iconName }) => iconName), ['mail-symbolic', undefined, undefined]);
});
