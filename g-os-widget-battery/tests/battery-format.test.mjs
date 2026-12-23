import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  batteryCompact, batteryIcon, formatDuration, levelColor, remainingText, stateLabel, textStyle,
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

test('package.json and widget.json have the same version', () => {
  const read = (name) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));
  assert.equal(read('widget.json').version, read('package.json').version);
});

test('the icon follows the level and the charge', () => {
  assert.equal(batteryIcon(78, false), 'battery-level-80-symbolic');
  assert.equal(batteryIcon(3, true), 'battery-level-0-charging-symbolic');
  assert.equal(batteryIcon(100, true), 'battery-level-100-charged-symbolic');
});

test('the bar shows the level and the time left', () => {
  const view = batteryCompact('78 %', 78, 'discharging', 'Restant 4 h 12 min', '#fff');
  assert.deepEqual([view.title, view.detail, view.pictures[0].icon], ['78 %', '4 h 12 min', 'battery-level-80-symbolic']);
  assert.equal(batteryCompact('—', null, 'unknown', '', '#fff').pictures[0].icon, 'battery-missing-symbolic');
});
