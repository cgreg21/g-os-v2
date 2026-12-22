import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveActiveTransfers } from '../dist/dock/models/transfer-progress.js';
import { isPartialDownloadName } from '../dist/dock/services/smart-stacks.js';

test('the most recent visible transfer of each application wins', () => {
  const first = new Map([['a.desktop', { progress: 0.2, visible: true, revision: 1 }], ['b.desktop', { progress: 0.5, visible: false, revision: 9 }]]);
  const second = new Map([['a.desktop', { progress: 0.7, visible: true, revision: 2 }]]);
  const active = resolveActiveTransfers([first, second]);
  assert.equal(active.get('a.desktop').progress, 0.7);
  assert.equal(active.has('b.desktop'), false);
});

test('partial downloads are recognised', () => {
  assert.ok(isPartialDownloadName('film.mkv.part'));
  assert.ok(isPartialDownloadName('setup.CRDOWNLOAD'));
  assert.equal(isPartialDownloadName('photo.jpg'), false);
});

test('Cover Flow centres the selected window and fans out the others', async () => {
  const { coverflowLayout } = await import('../dist/switcher/models/coverflow.js');
  const cards = coverflowLayout(5, 2, 1000, 600, 200, 150);
  assert.equal(cards[2].offset, 0);
  assert.equal(cards[2].scale, 1);
  assert.ok(cards[1].rotation > 0 && cards[3].rotation < 0);
});

test('the Dock reserves its surface plus its gap along its edge, the full monitor across it', async () => {
  const { dockGap, dockReservation } = await import('../dist/dock/models/dock-reservation.js');
  const monitor = { x: 0, y: 0, width: 1920, height: 1080 };
  assert.equal(dockGap(false, 12, 8), 20);
  assert.equal(dockGap(true, 12, 8), 0);
  assert.deepEqual(dockReservation(monitor, 0, { width: 600, height: 80 }, 20), { x: 0, y: 980, width: 1920, height: 100 });
  assert.deepEqual(dockReservation(monitor, 1, { width: 64, height: 500 }, 20), { x: 0, y: 0, width: 84, height: 1080 });
  assert.deepEqual(dockReservation(monitor, 2, { width: 64, height: 500 }, 20), { x: 1836, y: 0, width: 84, height: 1080 });
});

test('the Dock icons shrink just enough to show every item, and grow back', async () => {
  const { fittedIconSize, MINIMUM_FITTED_ICON_SIZE } = await import('../dist/dock/models/dock-fit.js');
  // A row of square icons, one widget 2.5 icons long and, with `fixed`, an item that ignores the icon size.
  const row = (count, size, fixed = 0) => {
    const items = count * size + size * 2.5 + fixed;
    return { items, length: items + 12 * count + 24, current: size, padding: 0 };
  };
  const settle = (count, options = {}) => {
    const { maximum = 48, start = maximum, limit = 1512, headroom = () => 0, fixed = 0 } = options;
    let size = start;
    for (let pass = 0; pass < 4; pass++) size = fittedIconSize({ ...row(count, size, fixed), maximum, limit, headroom });
    return size;
  };
  assert.equal(settle(20), 48);
  for (const headroom of [() => 0, (size) => size * 1.25]) for (const fixed of [0, 60]) for (const count of [24, 28, 35, 45]) {
    const size = settle(count, { headroom, fixed });
    assert.ok(size < 48 && size >= MINIMUM_FITTED_ICON_SIZE);
    assert.ok(row(count, size, fixed).length + 2 * headroom(size) <= 1512, `${count} items overflow at ${size}`);
    if (!fixed) assert.ok(row(count, size + 1).length + 2 * headroom(size + 1) > 1512, `${count} items could be larger than ${size}`);
    // The size does not depend on the one the Dock had before.
    if (!fixed) assert.equal(settle(count, { headroom, start: 20 }), size);
  }
  assert.equal(settle(20, { start: 20 }), 48);
  assert.equal(settle(300), MINIMUM_FITTED_ICON_SIZE);
  assert.equal(fittedIconSize({ maximum: 48, current: 48, padding: 0, length: 24, items: 0, limit: 1512, headroom: () => 0 }), 48);
});
