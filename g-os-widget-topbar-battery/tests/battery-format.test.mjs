import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batteryCompact } from '../dist/app/battery-format.js';

test('the bar shows the icon and the level', () => {
  const icon = (percentage, state) => batteryCompact({ percentage, state }, '#fff').pictures[0].icon;
  assert.equal(icon(47, 'discharging'), 'battery-level-50-symbolic');
  assert.equal(icon(47, 'charging'), 'battery-level-50-charging-symbolic');
  assert.equal(icon(100, 'fully-charged'), 'battery-level-100-charged-symbolic');
  assert.equal(batteryCompact({ percentage: 46.6, state: 'discharging' }, '#fff').title, '47 %');
  assert.equal(batteryCompact(null, '#fff').pictures[0].icon, 'battery-missing-symbolic');
});
