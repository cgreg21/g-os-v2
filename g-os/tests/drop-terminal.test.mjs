import assert from 'node:assert/strict';
import test from 'node:test';
import { dropTerminalFrame } from '../dist/terminal/models/drop-terminal.js';

test('the drop-down terminal takes two thirds of the width and half the height, centred under the bar', () => {
  assert.deepEqual(dropTerminalFrame({ x: 0, y: 0, width: 1536, height: 960 }, { x: 0, y: 32, width: 1536, height: 850 }),
    { x: 256, y: 32, width: 1024, height: 480 });
});

test('the drop-down terminal follows its screen and stays in its free area', () => {
  assert.deepEqual(dropTerminalFrame({ x: 1920, y: 100, width: 1200, height: 800 }, { x: 1920, y: 130, width: 1200, height: 300 }),
    { x: 2120, y: 130, width: 800, height: 300 });
});
