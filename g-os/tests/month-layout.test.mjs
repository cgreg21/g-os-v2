import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthLayout, monthStyles } from '../dist/panel/models/month-layout.js';

test('the month always fits in its room, with or without the week numbers', () => {
  for (const [width, height] of [[108, 116], [108, 140], [204, 140], [268, 300], [364, 396], [600, 200], [120, 800]]) {
    for (const columns of [7, 8]) {
      const layout = monthLayout(width, height, columns);
      const where = `${width}x${height}, ${columns} : ${JSON.stringify(layout)}`;
      assert.ok(layout.cell * 7.75 + (layout.showDate ? 76 : 0) <= height, where);
      assert.ok(layout.cell * columns <= width && layout.width <= width, where);
    }
  }
});

test("today's date only shows where the days keep a comfortable size", () => {
  assert.equal(monthLayout(204, 140, 7).showDate, false);
  assert.equal(monthLayout(120, 800, 7).showDate, false);
  assert.equal(monthLayout(364, 396, 7).showDate, true);
});

test('the days stay legible in a small card and do not grow without end', () => {
  const day = (width, height) => monthStyles(monthLayout(width, height, 7)).day;
  assert.match(day(108, 116), /width: 12px; .*font-size: 8px/);
  assert.match(day(2000, 2000), /width: 46px; .*font-size: 15px/);
});
