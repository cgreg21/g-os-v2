import assert from 'node:assert/strict';
import test from 'node:test';
import { TERMINAL_THEMES, terminalTheme } from '../dist/common/models/terminal-themes.js';
import { barInset, dropTerminalFrame } from '../dist/terminal/models/drop-terminal.js';

test('the drop-down terminal takes two thirds of the width and half the height, centred against the top edge', () => {
  assert.deepEqual(dropTerminalFrame({ x: 0, y: 0, width: 1536, height: 960 }, { x: 0, y: 32, width: 1536, height: 850 }),
    { x: 256, y: 0, width: 1024, height: 480 });
});

test('the drop-down terminal follows its screen and stays in its free area', () => {
  assert.deepEqual(dropTerminalFrame({ x: 1920, y: 100, width: 1200, height: 800 }, { x: 1920, y: 130, width: 1200, height: 300 }),
    { x: 2120, y: 100, width: 800, height: 330 });
});

test('the text of the drop-down terminal starts below the bar', () => {
  assert.equal(barInset({ x: 0, y: 100, width: 1200, height: 800 }, { x: 0, y: 162, width: 1200, height: 700 }), 62);
  assert.equal(barInset({ x: 0, y: 0, width: 1200, height: 800 }, { x: 0, y: 0, width: 1200, height: 800 }), 0);
});

test('each theme of the drop-down terminal is complete, and an unknown one gives the system theme', () => {
  assert.equal(new Set(TERMINAL_THEMES.map(({ id }) => id)).size, TERMINAL_THEMES.length);
  for (const { id, background, foreground, palette } of TERMINAL_THEMES) {
    assert.equal(palette.length, 16, id);
    for (const color of [...palette, ...(id === 'system' ? [] : [background, foreground])]) assert.match(color, /^#[0-9a-f]{6}$/, id);
  }
  assert.equal(terminalTheme('dracula').name, 'Dracula');
  assert.equal(terminalTheme('gone').id, 'system');
});
