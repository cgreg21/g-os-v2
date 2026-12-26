import test from 'node:test';
import assert from 'node:assert/strict';
import { Calls, shownIn, stackOf, stackOnto, turned, unstack, updateInstance } from '../src/widget-system/models/stacks.ts';
import { duplicateWidgetInstance } from '../src/widget-system/models/free-cell.ts';
import { readWidgetInstances } from '../src/widget-system/models/instances.ts';

const widget = (id, column, more = {}) => ({ id, widget: 'clock', target: 'desktop', monitor: 'monitor-0', column, row: 1, anchor: 'tl',
  offsetX: 0, offsetY: 0, columns: 7, rows: 4, locked: false, foreground: false, enabled: true, dockSize: 0, config: { id }, ...more });
const all = [widget('a', 0), widget('b', 10, { columns: 9, foreground: true }), widget('c', 20)];
const ids = (instances) => instances.map(({ id }) => id).join('');

test('a widget takes the place, the size and the layer of the one it is put on, and keeps its own settings', () => {
  const stacked = stackOnto(all, 'a', 'b', 'new');
  assert.equal(ids(stacked), 'bac');
  assert.deepEqual(stacked[1], { ...widget('a', 10, { columns: 9, foreground: true }), stack: 'new' });
  assert.equal(stacked[0].stack, 'new');
  assert.equal(stacked[2].stack, undefined);
  assert.equal(ids(stackOf(stacked, 'b')), 'ba');
});

test('a stack put on a widget brings all of its widgets', () => {
  const stacked = stackOnto(stackOnto(all, 'a', 'b', 'one'), 'a', 'c', 'two');
  assert.equal(ids(stackOf(stacked, 'c')), 'cba');
  assert.ok(stacked.every(({ column, stack }) => column === 20 && stack === 'two'));
  // On itself, or on a widget that is gone, nothing happens.
  assert.deepEqual(stackOnto(stacked, 'a', 'b', 'x'), stacked);
  assert.deepEqual(stackOnto(all, 'a', 'gone', 'x'), all);
});

test('the widgets of a stack move together, but keep their configuration', () => {
  const moved = updateInstance(stackOnto(all, 'a', 'b', 's'), 'a', { column: 3, rows: 8, enabled: false, config: { x: 1 } });
  const [b, a, c] = moved;
  assert.deepEqual([b.column, b.rows, b.enabled, b.config], [3, 8, true, { id: 'b' }]);
  assert.deepEqual([a.column, a.rows, a.enabled, a.config], [3, 8, false, { x: 1 }]);
  assert.deepEqual(c, all[2]);
});

test('a widget leaves its stack for a free cell', () => {
  const stacked = stackOnto(all, 'a', 'b', 's');
  const left = unstack(stacked, 'a', { column: 1, row: 2 }).find(({ id }) => id === 'a');
  assert.deepEqual([left.stack, left.column, left.row, left.columns], [undefined, 1, 2, 9]);
  assert.equal(unstack(stacked, 'a', null).find(({ id }) => id === 'a').column, 10);
});

test('the stack is saved, on the desktop only, and a copy is not in it', () => {
  const read = readWidgetInstances(JSON.stringify([widget('a', 0, { stack: 's' }), widget('b', 0, { stack: 5 }), widget('d', 0, { stack: 's', target: 'dock' })]));
  assert.deepEqual(read.map(({ stack }) => stack), ['s', undefined, undefined]);
  assert.ok(!('stack' in read[1]));
  const copy = duplicateWidgetInstance(read[0], read, [{ id: 'monitor-0', width: 1500, height: 900 }], 32, 'e');
  assert.equal(copy.stack, undefined);
});

test('the chosen widget is shown while it has something to show', () => {
  assert.equal(shownIn(['a', 'b', 'c'], ['z', 'b']), 'b');
  assert.equal(shownIn(['a', 'c'], ['b']), 'a');
  assert.equal(shownIn([], ['b']), undefined);
  assert.equal(turned(['a', 'b', 'c'], 'c', 1), 'a');
  assert.equal(turned(['a', 'b', 'c'], 'a', -1), 'c');
  assert.equal(turned([], undefined, 1), undefined);
});

test('the latest call is heard, until it ends or is turned down', () => {
  const calls = new Calls();
  assert.equal(calls.latest(['a', 'b']), undefined);
  calls.update('a', true);
  calls.update('b', true);
  calls.update('a', true);
  assert.equal(calls.latest(['a', 'b']), 'b');
  assert.equal(calls.latest(['a']), 'a');
  calls.turnDown(['a', 'b', 'c']);
  calls.update('b', true);
  assert.equal(calls.latest(['a', 'b']), undefined);
  // It can call again once it has stopped.
  calls.update('b', false);
  calls.update('b', true);
  assert.equal(calls.latest(['a', 'b']), 'b');
});
