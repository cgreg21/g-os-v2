import assert from 'node:assert/strict';
import test from 'node:test';
import { alertOf, isAccessory, LowBatteries } from '../src/accessories/models/accessory-battery.ts';

const mouse = (percentage, charging = false) => ({ path: '/mouse', kind: 5, model: 'MX Master', percentage, charging });

test('the battery of the computer, the mains and a screen are not accessories', () => {
  assert.equal(isAccessory(5, false), true);
  assert.equal(isAccessory(2, false), true, 'some headsets say they are a battery');
  assert.equal(isAccessory(2, true), false);
  for (const kind of [1, 3, 4]) assert.equal(isAccessory(kind, false), false);
});

test('a low battery is told once, until it is charged', () => {
  const low = new LowBatteries();
  assert.equal(low.update(mouse(31), 30), false);
  assert.equal(low.update(mouse(30), 30), true);
  assert.equal(low.update(mouse(29), 30), false);
  assert.equal(low.update(mouse(33), 30), false, 'a level that wavers');
  assert.equal(low.update(mouse(30), 30), false);
  assert.equal(low.update(mouse(20, true), 30), false);
  assert.equal(low.update(mouse(20), 30), true, 'unplugged too early');
  assert.equal(low.update({ ...mouse(10), path: '/keyboard' }, 30), true, 'each accessory on its own');
});

test('a device that does not know its level yet is not low', () => {
  assert.equal(new LowBatteries().update(mouse(0), 30), false);
});

test('the alert names the accessory', () => {
  assert.deepEqual(alertOf(mouse(29.6)), { title: 'Souris à recharger bientôt', body: 'MX Master : 30 % de batterie', icon: 'input-mouse-symbolic' });
  assert.equal(alertOf({ ...mouse(12), kind: 99, model: ' ' }).body, '12 % de batterie');
});
