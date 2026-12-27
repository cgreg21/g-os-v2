import assert from 'node:assert/strict';
import test from 'node:test';
import { DOT_SPACE, iconAlignment, NAME_GAP, nameRoom, PILE_MARGIN, pileExtent, rowHeight } from '../src/dock/models/dock-pile.ts';

const options = { 'icon-size': 48, 'text-size': 12, spacing: 6 };

test('the icons of a pile are over the icon of the Dock', () => {
  // The popup is put so that this part of its width is over the middle of the Dock icon.
  const width = 300;
  assert.equal(iconAlignment(width, 48) * width, width - PILE_MARGIN - DOT_SPACE - 24);
  assert.equal(iconAlignment(0, 48), 0.5);
});

test('a name takes the room left of its icon, and stays readable at the edge of the screen', () => {
  assert.equal(nameRoom(900, 0, 48), 260);
  assert.equal(nameRoom(1100, 1000, 48), 80);
  assert.equal(nameRoom(200, 0, 48), 200 - 24 - NAME_GAP - 2 * PILE_MARGIN);
  assert.equal(nameRoom(Infinity, 0, 48), 260);
});

test('a row is as high as its icon, or as a large text', () => {
  assert.equal(rowHeight(options), 48);
  assert.equal(rowHeight({ ...options, 'icon-size': 16, 'text-size': 20 }), 36);
});

test('a pile scrolls only when the screen is too low, with a row cut in two at the end', () => {
  assert.deepEqual(pileExtent(10, options, 960), { seen: 10, scroll: 0 });
  assert.deepEqual(pileExtent(30, options, 960), { seen: 14, scroll: Math.round(13.5 * 54) + PILE_MARGIN });
});
