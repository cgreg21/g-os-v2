import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ringSize, storageCompact, storageView, usedPercent } from '../dist/app/storage-format.js';

const bytes = (value) => `${value} o`;

test('the share in use is rounded and never above 100', () => {
  assert.equal(usedPercent({ total: 200, free: 50 }), 75);
  assert.equal(usedPercent({ total: 3, free: 1 }), 67);
  assert.equal(usedPercent({ total: 0, free: 0 }), 0);
  assert.equal(usedPercent({ total: 10, free: 20 }), 0);
});

test('a reading gives the texts and the ring', () => {
  const view = storageView({ total: 200, free: 50 }, '~', bytes);
  assert.equal(view.valueText, '50 o');
  assert.equal(view.totalText, 'libres sur 200 o');
  assert.equal(view.ring, 75);
  assert.equal(view.ringLabel, '75 %');
  assert.equal(view.pathText, 'Dossier personnel');
  assert.equal(view.full, false);
});

test('a disk that is nearly full is told, and the sizes have a comma', () => {
  const view = storageView({ total: 100, free: 10 }, '/mnt', () => '1.5 Gio');
  assert.equal(view.pathText, 'Presque plein');
  assert.equal(view.full, true);
  assert.equal(view.valueText, '1,5 Gio');
  assert.equal(storageView({ total: 100, free: 11 }, '~', () => '475.4 Gio').totalText, 'libres sur 475 Gio');
  assert.equal(storageView({ total: 100, free: 11 }, '/mnt', bytes).pathText, '/mnt');
});

test('the bar and the Dock show the share in use, in orange when the disk is nearly full', () => {
  const view = storageView({ total: 200, free: 50 }, '~', bytes);
  assert.deepEqual(storageCompact(view, 'line').pictures, [{ icon: 'drive-harddisk-symbolic', text: '75 %', alert: false }]);
  assert.deepEqual(storageCompact(view, 'square').pictures, [{ ring: 75, text: '75 %', alert: false }]);
  const large = storageCompact(view, 'large');
  assert.deepEqual([large.pictures[0].text, large.title, large.detail], ['75', '50 o', 'sur 200 o']);
  assert.equal(storageCompact(storageView({ total: 100, free: 5 }, '~', bytes), 'line').pictures[0].alert, true);
});

test('the ring follows the card, within its limits', () => {
  assert.ok(ringSize(256, 160) <= 160 - 58);
  assert.equal(ringSize(100, 100), 56);
  assert.equal(ringSize(2000, 2000), 120);
});
