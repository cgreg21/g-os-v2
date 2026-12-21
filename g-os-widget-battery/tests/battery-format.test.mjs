import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  fitScale, formatDuration, levelColor, remainingText, stateLabel, textStyle,
} from '../dist/app/battery-format.js';

test('durations read as hours and minutes', () => {
  assert.equal(formatDuration(35 * 60), '35 min');
  assert.equal(formatDuration(2 * 3600 + 5 * 60), '2 h 05 min');
  assert.equal(formatDuration(59 * 60 + 40), '1 h 00 min');
});

test('the remaining time follows the state', () => {
  assert.equal(remainingText('discharging', 4 * 3600 + 12 * 60, null), 'Restant 4 h 12 min');
  assert.equal(remainingText('charging', null, 50 * 60), 'Complète dans 50 min');
  assert.equal(remainingText('charging', 600, null), '');
  assert.equal(remainingText('fully-charged', null, null), '');
});

test('every UPower state has a label', () => {
  assert.equal(stateLabel('discharging'), 'Sur batterie');
  assert.equal(stateLabel('charging'), 'En charge');
  assert.equal(stateLabel('unknown'), '');
});

test('the level turns orange then red only while discharging', () => {
  assert.equal(levelColor(50, 'discharging', '#fff'), '#fff');
  assert.equal(levelColor(20, 'discharging', '#fff'), '#ff9f0a');
  assert.equal(levelColor(10, 'discharging', '#fff'), '#ff453a');
  assert.equal(levelColor(5, 'charging', '#fff'), '#fff');
});

test('textStyle builds an inline St style declaration', () => {
  assert.equal(textStyle(48, '#ffffff', true), 'font-size: 48px; color: #ffffff; font-weight: bold;');
});

test('fitScale grows the text to fill a larger widget and shrinks it for a smaller one', () => {
  // Content of 200x100 at scale 1 (padding included: 216x116), allocated 416x216: fits twice as large.
  assert.equal(fitScale({ width: 216, height: 116 }, { width: 416, height: 216 }, 1), 2);
  // Same content at scale 2 (416x216 measured), allocated 216x116: back to scale 1.
  assert.equal(fitScale({ width: 416, height: 216 }, { width: 216, height: 116 }, 2), 1);
  assert.equal(fitScale({ width: 216, height: 116 }, { width: 2000, height: 2000 }, 1), 4);
  assert.equal(fitScale({ width: 216, height: 116 }, { width: 20, height: 20 }, 1), 0.3);
  assert.equal(fitScale({ width: 216, height: 116 }, { width: 8, height: 8 }, 1), null);
});

test('package.json and widget.json have the same version', () => {
  const read = (name) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));
  assert.equal(read('widget.json').version, read('package.json').version);
});
