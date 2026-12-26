// The place of the desktop widgets when their screen changes: resolution, scale, rotation, room taken by a bar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { equivalentRect, placedOn } from '../dist/widget-system/models/equivalent-place.js';
import { anchorFraction, anchorPoint, ANCHORS, storeAnchorPoint } from '../dist/widget-system/models/desktop-geometry.js';
import { duplicateWidgetInstance, nextWidgetGridCell } from '../dist/widget-system/models/free-cell.js';
import { widgetGridPlacement } from '../dist/widget-system/models/instances.js';
import { stackOnto, unstack, updateInstance } from '../dist/widget-system/models/stacks.js';

const GRID = 32;
const FULL = { width: 1536, height: 928 };
const AREAS = { scale: { width: 1280, height: 768 }, sharper: { width: 1920, height: 1168 }, turned: { width: 960, height: 1504 }, small: { width: 1024, height: 736 } };

/** A widget put at a rectangle of an area, measured from one of its points. */
const put = (id, [x, y, columns, rows], anchor = 'tl', area = FULL, more = {}) => ({
  id, widget: 'clock', target: 'desktop', monitor: 'eDP-1', anchor, columns, rows,
  ...storeAnchorPoint(anchorPoint({ x, y, width: columns * GRID, height: rows * GRID }, anchor), GRID),
  areaWidth: area.width, areaHeight: area.height, locked: false, foreground: false, enabled: true, dockSize: 0, config: {}, ...more,
});
/** Where the widgets are on an area, by id. */
const on = (instances, area) => new Map([...placedOn(instances, area, GRID)].map(([id, one]) => [id, widgetGridPlacement(one, { x: 0, y: 0, ...area }, GRID)]));
const overlap = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test('on the area it was put on, a widget is exactly where it was put', () => {
  for (const anchor of ANCHORS) {
    const one = put('a', [333, 217, 7, 4], anchor);
    assert.equal(placedOn([one], FULL, GRID).get('a'), one);
    assert.deepEqual(on([one], FULL).get('a'), { x: 333, y: 217, width: 224, height: 128 });
  }
});

test('a widget of a former version, which does not say its area, stays where it is', () => {
  const { areaWidth: _w, areaHeight: _h, ...old } = put('a', [320, 64, 7, 4]);
  assert.equal(placedOn([old], AREAS.scale, GRID).get('a'), old);
});

test('a widget against an edge stays against it, at the same distance, whatever its anchor point', () => {
  for (const area of Object.values(AREAS)) {
    for (const anchor of ANCHORS) {
      const right = on([put('a', [1536 - 224 - 20, 928 - 128 - 32, 7, 4], anchor)], area).get('a');
      assert.deepEqual([area.width - right.x - right.width, area.height - right.y - right.height], [20, 32], anchor);
      const left = on([put('a', [0, 32, 7, 4], anchor)], area).get('a');
      assert.deepEqual([left.x, left.y], [0, 32], anchor);
    }
  }
});

test('a widget in the middle stays in the middle', () => {
  for (const area of Object.values(AREAS)) {
    for (const anchor of ANCHORS) {
      const { x, y, width, height } = on([put('a', [656, 400, 7, 4], anchor)], area).get('a');
      assert.deepEqual([x + width / 2, y + height / 2], [area.width / 2, area.height / 2], anchor);
    }
  }
});

test('elsewhere, the anchor point keeps its place in proportion, within half a cell', () => {
  for (const area of Object.values(AREAS)) {
    for (const anchor of ANCHORS) {
      const before = anchorPoint({ x: 420, y: 250, width: 224, height: 128 }, anchor);
      const after = anchorPoint(on([put('a', [420, 250, 7, 4], anchor)], area).get('a'), anchor);
      assert.ok(Math.abs(after.x - before.x * area.width / FULL.width) <= GRID / 2 + 1, `${anchor} x ${after.x}`);
      assert.ok(Math.abs(after.y - before.y * area.height / FULL.height) <= GRID / 2 + 1, `${anchor} y ${after.y}`);
    }
  }
});

test('left and right, the places are the mirror of each other', () => {
  const mirror = { tl: 'tr', ml: 'mr', bl: 'br', tr: 'tl', mr: 'ml', br: 'bl', tc: 'tc', mc: 'mc', bc: 'bc' };
  for (const area of Object.values(AREAS)) {
    for (const anchor of ANCHORS) {
      const rect = { x: 160, y: 96, width: 224, height: 128 };
      const one = equivalentRect(rect, FULL, area, anchor, GRID);
      const other = equivalentRect({ ...rect, x: FULL.width - 160 - 224 }, FULL, area, mirror[anchor], GRID);
      assert.equal(area.width - other.x - other.width, one.x, anchor);
    }
  }
});

test('a bar that takes a little room moves only what it would cover', () => {
  const all = [put('top', [64, 64, 7, 4]), put('middle', [640, 320, 7, 4]), put('bottom', [64, 928 - 128, 7, 4])];
  const places = on(all, { width: 1536, height: 900 });
  assert.deepEqual([places.get('top').y, places.get('middle').y, places.get('bottom').y], [64, 320, 900 - 128]);
});

test('widgets side by side do not go over each other on a smaller screen, and stay in the same order', () => {
  const row = [0, 1, 2, 3].map((index) => put(`${index}`, [32 + index * 256, 96, 8, 4]));
  const places = [...on(row, AREAS.scale).values()];
  for (let index = 1; index < places.length; index++) assert.ok(places[index].x >= places[index - 1].x + places[index - 1].width);
  assert.ok(places.every(({ y }) => y === places[0].y));
});

test('widgets put one over another on purpose stay so', () => {
  const places = on([put('a', [320, 320, 10, 10]), put('b', [384, 384, 4, 3])], AREAS.scale);
  assert.ok(overlap(places.get('a'), places.get('b')));
});

test('any layout stays on the screen, without a new overlap while there is room, and comes back exactly', () => {
  let seed = 7;
  const random = (most) => { seed = (seed * 48271) % 2147483647; return seed % most; };
  for (let round = 0; round < 300; round++) {
    const all = [];
    for (let index = 0; index < 7; index++) {
      const [columns, rows] = [3 + random(6), 2 + random(4)];
      const spot = [random(1536 - columns * GRID), random(928 - rows * GRID), columns, rows];
      const rect = { x: spot[0], y: spot[1], width: columns * GRID, height: rows * GRID };
      if (![...on(all, FULL).values()].some((other) => overlap(rect, other))) all.push(put(`${index}`, spot, ANCHORS[random(9)]));
    }
    for (const [name, area] of Object.entries(AREAS)) {
      const placed = placedOn(all, area, GRID);
      const places = [...on(all, area).values()];
      for (const [index, one] of places.entries()) {
        assert.ok(one.x >= 0 && one.y >= 0 && one.x + one.width <= area.width && one.y + one.height <= area.height, name);
        assert.ok(places.every((other, at) => at === index || !overlap(one, other)), `${name} ${round}`);
      }
      // What the desktop shows is a layout of that area: put there, it does not move.
      assert.deepEqual([...on([...placed.values()], area).values()], places);
    }
    assert.deepEqual([...placedOn(all, FULL, GRID).values()], all);
  }
});

test('a widget moved on the new area stays where it was put, and the others go back to their first place', () => {
  const all = [put('a', [32, 96, 8, 4]), put('b', [600, 96, 8, 4])];
  const moved = updateInstance(all, 'a', { ...storeAnchorPoint({ x: 224, y: 96 }, GRID), areaWidth: AREAS.scale.width, areaHeight: AREAS.scale.height });
  const now = on(moved, AREAS.scale);
  assert.deepEqual([now.get('a').x, now.get('a').y], [224, 96]);
  assert.ok(!overlap(now.get('a'), now.get('b')));
  const back = on(moved, FULL);
  assert.deepEqual([back.get('b').x, back.get('b').y], [600, 96]);
  assert.ok(!overlap(back.get('a'), back.get('b')));
});

test('the widgets of a stack stay together, and take the area of the one they are put on', () => {
  const all = [put('a', [600, 300, 7, 4]), put('b', [900, 96, 9, 5], 'tr', AREAS.sharper), put('c', [800, 330, 7, 4])];
  const stacked = stackOnto(all, 'a', 'b', 's');
  assert.deepEqual(stacked.find(({ id }) => id === 'a').areaWidth, AREAS.sharper.width);
  for (const area of Object.values(AREAS)) {
    const places = on(stacked, area);
    assert.deepEqual(places.get('a'), places.get('b'));
  }
});

test('a free cell is looked for among the widgets as they are now, and says its area', () => {
  const { width, height } = AREAS.scale;
  const right = put('a', [1536 - 224, 0, 7, 4], 'tr');
  const cell = nextWidgetGridCell([right, put('b', [0, 0, 32, 28], 'tl', AREAS.scale)], 'eDP-1', 7, 4, GRID, width, height);
  assert.deepEqual(cell, { column: 32, row: 4, areaWidth: width, areaHeight: height });
  const [free] = unstack([right], 'a', cell);
  assert.deepEqual([free.column, free.areaWidth, free.anchor], [32, width, 'tl']);
  const copy = duplicateWidgetInstance(right, [right], [{ id: 'eDP-1', width, height }], GRID, 'x');
  assert.deepEqual([copy.column, copy.row, copy.areaWidth], [0, 0, width]);
  assert.equal(anchorFraction(copy.anchor)[0], 0);
});
