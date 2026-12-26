// The built-in screen that follows the motion sensor, and the screens that stay next to each other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transformFor, uprightSide } from '../dist/rotation/models/orientation.js';
import { isBuiltIn, monitorsPayload } from '../dist/core/models/monitors-config.js';
import { displayScaleApplyPayload, displayTransformApplyPayload, ORIENTATIONS } from '../dist/panel/models/display-scale.js';

const RIGHT = 3;
const screen = (connector, width, height) => [[connector, '', '', ''], [['other', 1, 1, 60, 1, [1], {}], [`${width}x${height}`, width, height, 60, 1, [1, 1.25], { 'is-current': true }]], {}];
const state = (logicalMonitors, monitors, layout = 1) => ({ serial: 7, monitors, logicalMonitors, properties: { 'layout-mode': layout } });
const logical = (x, y, scale, transform, primary, connector) => [x, y, scale, transform, primary, [[connector, '', '', '']], {}];
const places = (payload) => payload.logicalMonitors.map(([x, y, , transform]) => [x, y, transform]);

test('a panel mounted upright turns as the sensor says', () => {
  assert.deepEqual(['normal', 'left-up', 'bottom-up', 'right-up'].map((side) => transformFor(side, 0)), [0, 1, 2, 3]);
});

test('a panel mounted on its side is upright when its right side is up', () => {
  assert.deepEqual(['right-up', 'normal', 'left-up', 'bottom-up'].map((side) => transformFor(side, RIGHT)), [0, 1, 2, 3]);
});

test('lying flat, the screen stays as it is, and a correction adds quarter turns', () => {
  assert.equal(transformFor('undefined', RIGHT), null);
  assert.equal(transformFor('right-up', RIGHT, 2), 2);
  assert.equal(transformFor('bottom-up', RIGHT, 1), 0);
});

test('the mounting of the panel comes from the kernel command line, or from its own mode', () => {
  const shown = { width: 1920, height: 1200 };
  assert.equal(uprightSide('DSI-1', 'quiet video=DSI-1:panel_orientation=right_side_up rhgb', '1200x1920\n', shown), RIGHT);
  assert.equal(uprightSide('DSI-1', 'video=DSI-1:1200x1920@50,panel_orientation=left_side_up', '1200x1920', shown), 1);
  assert.equal(uprightSide('eDP-1', 'video=DSI-1:panel_orientation=right_side_up', '1920x1200', shown), 0);
  assert.equal(uprightSide('DSI-1', '', '1200x1920\n1200x1920\n', shown), RIGHT);
  assert.equal(uprightSide('eDP-1', '', '', shown), 0);
});

test('alone, the screen turns with its mode and its scale', () => {
  const one = state([logical(0, 0, 1.25, 0, true, 'DSI-1')], [screen('DSI-1', 1920, 1200)]);
  assert.deepEqual(monitorsPayload(one, () => ({ transform: 1 })), {
    serial: 7, logicalMonitors: [[0, 0, 1.25, 1, true, [['DSI-1', '1920x1200', {}]]]], properties: { layout: 1 },
  });
});

test('the screens around the one that turns still touch it, both ways', () => {
  const monitors = [screen('DSI-1', 1920, 1200), screen('HDMI-1', 1920, 1080), screen('DP-1', 1280, 720)];
  const before = state([logical(1920, 0, 1.25, 0, true, 'DSI-1'), logical(0, 0, 1, 0, false, 'HDMI-1'), logical(3456, 100, 1, 0, false, 'DP-1')], monitors);
  const turn = (from, transform) => monitorsPayload(from, ([, , , , , [[connector]]]) => connector === 'DSI-1' ? { transform } : {});
  const turned = turn(before, 1);
  assert.deepEqual(places(turned), [[1920, 0, 1], [0, 0, 0], [2880, 100, 0]]);
  const back = turn(state(turned.logicalMonitors, monitors), 0);
  assert.deepEqual(places(back), [[1920, 0, 0], [0, 0, 0], [3456, 100, 0]]);
});

test('laid out in physical pixels, the scale does not count; a screen without a mode changes nothing', () => {
  const monitors = [screen('DSI-1', 1920, 1200), screen('HDMI-1', 1920, 1080)];
  const before = state([logical(0, 0, 2, 0, true, 'DSI-1'), logical(1920, 0, 1, 0, false, 'HDMI-1')], monitors, 2);
  assert.deepEqual(places(monitorsPayload(before, ([, , , , primary]) => primary ? { transform: 3 } : {})), [[0, 0, 3], [1200, 0, 0]]);
  assert.equal(monitorsPayload(state([logical(0, 0, 1, 0, true, 'DSI-1')], []), () => ({})), null);
});

test('changing the scale keeps the rotation of the screen and its neighbours', () => {
  const before = state([logical(0, 0, 1, 1, true, 'DSI-1'), logical(1200, 0, 1, 0, false, 'HDMI-1')], [screen('DSI-1', 1920, 1200), screen('HDMI-1', 1920, 1080)]);
  const { logicalMonitors } = displayScaleApplyPayload(before, 'DSI-1', 1.25);
  assert.deepEqual(logicalMonitors.map(([x, y, scale, transform]) => [x, y, scale, transform]), [[0, 0, 1.25, 1], [960, 0, 1, 0]]);
  assert.equal(displayScaleApplyPayload(before, 'eDP-9', 1), null);
});

test('a screen is turned by hand without the others', () => {
  const before = state([logical(0, 0, 1, 0, true, 'DSI-1'), logical(1920, 0, 1, 0, false, 'HDMI-1')], [screen('DSI-1', 1920, 1200), screen('HDMI-1', 1920, 1080)]);
  assert.deepEqual(ORIENTATIONS.map((_, transform) => places(displayTransformApplyPayload(before, 'HDMI-1', transform))[1]), [[1920, 0, 0], [1920, 0, 1], [1920, 0, 2], [1920, 0, 3]]);
  assert.equal(displayTransformApplyPayload(before, 'eDP-9', 1), null);
});

test('the built-in screen is known by what Mutter says of it', () => {
  const [inside, outside] = [screen('DSI-1', 1920, 1200), screen('HDMI-1', 1920, 1080)];
  inside[2] = { 'is-builtin': true };
  const both = state([], [inside, outside]);
  assert.deepEqual(['DSI-1', 'HDMI-1', 'eDP-9'].map((connector) => isBuiltIn(both, connector)), [true, false, false]);
});
