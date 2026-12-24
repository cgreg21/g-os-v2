import assert from 'node:assert/strict';
import test from 'node:test';
import { brightnessIn, connectorOf } from '../dist/brightness/models/ddc.js';

test('a connector of the kernel is found under the name GNOME gives it', () => {
  assert.equal(connectorOf('card1-HDMI-A-1'), 'HDMI-1');
  assert.equal(connectorOf('card0-DP-2'), 'DP-2');
  assert.equal(connectorOf('card1-DVI-D-1'), 'DVI-D-1');
});

test('the brightness is read in the answer of ddcutil', () => {
  assert.deepEqual(brightnessIn('VCP 10 C 50 100\n'), { value: 50, maximum: 100 });
  assert.deepEqual(brightnessIn('Some warning\nVCP 10 C 300 255\n'), { value: 255, maximum: 255 });
  assert.equal(brightnessIn('VCP 10 C 0 0\n'), null);
  assert.equal(brightnessIn('VCP 10 ERR\n'), null);
  assert.equal(brightnessIn(''), null);
});
