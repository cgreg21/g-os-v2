import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textGlass, tintOf } from '../dist/widget-system/models/text-glass.js';
import { widgetConfiguration } from '../dist/widget-system/models/instances.js';

test('the texts are ordinary unless the user asks for glass', () => {
  assert.equal(textGlass(widgetConfiguration([], {}), undefined), null);
  assert.deepEqual(textGlass(widgetConfiguration([], { 'text-glass': true }), undefined), { radius: 12, tint: 0.6 });
  assert.deepEqual(textGlass(widgetConfiguration([], { 'text-glass': true, 'text-glass-radius': 500, 'text-glass-tint': -3 }), undefined), { radius: 60, tint: 0 });
});

test('small letters keep their colour, large ones are glass', () => {
  assert.equal(tintOf(12, 0.6), 1);
  assert.equal(tintOf(16, 0), 1);
  assert.equal(tintOf(24, 0.5), 0.75);
  assert.equal(tintOf(40, 0.6), 0.6);
  assert.equal(tintOf(Number.POSITIVE_INFINITY, 0), 0);
});

test('a widget with options of its own is left alone', () => {
  assert.equal(textGlass(widgetConfiguration([], { 'text-glass': true }), { textGlass: false }), null);
});
