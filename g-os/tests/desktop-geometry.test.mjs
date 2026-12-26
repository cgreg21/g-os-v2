// Layout editing of the desktop widgets: anchors, snapping and resizing, in pixels relative to the work area.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  anchorPoint, fitAnchor, nearestAnchor, resizeRect, snapAnchor, storeAnchorPoint, storedAnchorPoint,
} from '../dist/widget-system/models/desktop-geometry.js';
import { duplicateWidgetInstance } from '../dist/widget-system/models/free-cell.js';
import { widgetGridPlacement, widgetMinimumCells } from '../dist/widget-system/models/instances.js';

const cell = 32;
const area = { x: 100, y: 50, width: 640, height: 480 };
const widget = (overrides = {}) => ({ id: 'w', widget: 'clock', target: 'desktop', monitor: 'DP-1', column: 0, row: 0,
  columns: 4, rows: 3, locked: false, foreground: false, enabled: true, dockSize: 0, config: {}, ...overrides });

test('a widget without anchor is placed by its top-left cell, as before', () => {
  const placement = widgetGridPlacement(widget({ column: 2, row: 3 }), area, cell);
  assert.deepEqual(placement, { x: 100 + 64, y: 50 + 96, width: 128, height: 96 });
});

test('a widget is placed from its anchor point', () => {
  // Centre anchor: the anchor point sits on cell (10, 5); the widget is centred on it.
  const centre = widgetGridPlacement(widget({ column: 10, row: 5, anchor: 'mc' }), area, cell);
  assert.equal(centre.x, 100 + 10 * 32 - 64);
  assert.equal(centre.y, 50 + 5 * 32 - 48);
  // Bottom-right anchor: the widget ends on the anchor point.
  const bottomRight = widgetGridPlacement(widget({ column: 10, row: 5, anchor: 'br' }), area, cell);
  assert.equal(bottomRight.x + bottomRight.width, 100 + 10 * 32);
  assert.equal(bottomRight.y + bottomRight.height, 50 + 5 * 32);
});

test('a placement stays inside the work area', () => {
  const placement = widgetGridPlacement(widget({ column: 0, row: 0, anchor: 'br' }), area, cell);
  assert.equal(placement.x, area.x);
  assert.equal(placement.y, area.y);
});

test('the stored form of an anchor point round-trips and keeps the sub-cell offset', () => {
  const stored = storeAnchorPoint({ x: 100, y: 70 }, 32);
  assert.deepEqual(stored, { column: 3, row: 2, offsetX: 4, offsetY: 6 });
  assert.deepEqual(storedAnchorPoint(stored, 32), { x: 100, y: 70 });
});

test('moving the anchor keeps the widget where it is on screen', () => {
  const rect = { x: 40, y: 24, width: 128, height: 96 };
  for (const anchor of ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br']) {
    const stored = storeAnchorPoint(anchorPoint(rect, anchor), cell);
    const placed = widgetGridPlacement(widget({ ...stored, anchor }), { x: 0, y: 0, width: 2000, height: 2000 }, cell);
    assert.deepEqual([placed.x, placed.y, placed.width, placed.height], [rect.x, rect.y, rect.width, rect.height], anchor);
  }
});

test('an anchor point snaps to the grid, or to a centre line when close to it', () => {
  assert.deepEqual(snapAnchor({ x: 70, y: 40 }, area, cell), { x: 64, y: 32 });
  const nearCentre = snapAnchor({ x: area.width / 2 + 5, y: area.height / 2 - 3 }, area, cell);
  assert.deepEqual(nearCentre, { x: area.width / 2, y: area.height / 2 });
  // The centre line is not on the grid here: the stored offset keeps the anchor exactly on it.
  const stored = storeAnchorPoint(nearCentre, cell);
  assert.equal(storedAnchorPoint(stored, cell).x, area.width / 2);
});

test('a dragged widget is kept inside the work area by its anchor', () => {
  const size = { width: 640, height: 480 };
  assert.deepEqual(fitAnchor({ x: -20, y: 900 }, 128, 96, 'tl', size), { x: 0, y: 384 });
  assert.deepEqual(fitAnchor({ x: 0, y: 0 }, 128, 96, 'mc', size), { x: 64, y: 48 });
});

test('the nearest of the nine anchors is chosen on release', () => {
  const rect = { x: 0, y: 0, width: 128, height: 96 };
  assert.equal(nearestAnchor({ x: 2, y: 3 }, rect), 'tl');
  assert.equal(nearestAnchor({ x: 64, y: 47 }, rect), 'mc');
  assert.equal(nearestAnchor({ x: 126, y: 94 }, rect), 'br');
  assert.equal(nearestAnchor({ x: 64, y: 90 }, rect), 'bc');
});

test('resizing from an edge moves that edge to the grid and keeps the opposite one', () => {
  const rect = { x: 64, y: 32, width: 128, height: 96 };
  // Right edge dragged to x=230: snapped to the grid line 224.
  assert.deepEqual(resizeRect(rect, [1, 0], { x: 230, y: 0 }, cell, { width: 32, height: 32 }, area),
    { x: 64, y: 32, width: 160, height: 96 });
  // Left edge dragged to the right of the right edge: stops at the minimum width.
  assert.deepEqual(resizeRect(rect, [-1, 0], { x: 400, y: 0 }, cell, { width: 64, height: 32 }, area),
    { x: 128, y: 32, width: 64, height: 96 });
});

test('resizing never goes past the work area', () => {
  const rect = { x: 0, y: 0, width: 64, height: 64 };
  const grown = resizeRect(rect, [1, 1], { x: 5000, y: 5000 }, cell, { width: 32, height: 32 }, { width: 100, height: 70 });
  assert.deepEqual(grown, { x: 0, y: 0, width: 96, height: 64 });
});

test('the minimum size of a widget is given in cells', () => {
  assert.deepEqual(widgetMinimumCells({ width: 96, height: 64 }, 32), { columns: 3, rows: 2 });
  assert.deepEqual(widgetMinimumCells(undefined, 32), { columns: 3, rows: 2 });
});

test('a duplicate is placed by its top-left cell and loses its anchor', () => {
  const original = widget({ column: 5, row: 5, anchor: 'mc', offsetX: 4 });
  const copy = duplicateWidgetInstance(original, [original], [{ id: 'DP-1', width: 640, height: 480, workArea: area }], 32, 'copy');
  assert.equal(copy.anchor, 'tl');
  assert.equal(copy.offsetX, 0);
});
