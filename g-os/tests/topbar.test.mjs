import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PANEL_LAYOUT, normalizePanelLayout, widgetLayoutId, isWidgetLayoutId } from '../dist/panel/models/panel-layout.js';
import { readWidgetInstances } from '../dist/widget-system/models/instances.js';
import { requiredPreviewKeys, missingPreviews } from '../dist/widget-system/models/previews.js';
import { WIDGET_TARGETS } from '../dist/widget-system/models/targets.js';

const ID = '3f2c9a1e-8b7d-4c6a-9e5f-1a2b3c4d5e6f';

test('a top bar widget has a layout id that is recognised as a widget', () => {
  assert.equal(widgetLayoutId(ID), `widget-${ID}`);
  assert.equal(isWidgetLayoutId(widgetLayoutId(ID)), true);
  assert.equal(isWidgetLayoutId('tray-app'), false);
});

test('a new top bar widget is placed with the application icons, in the tray zone', () => {
  const layout = normalizePanelLayout([], [widgetLayoutId(ID)]);
  assert.equal(layout.length, DEFAULT_PANEL_LAYOUT.length + 1);
  assert.ok(layout.includes(`right:${widgetLayoutId(ID)}`));
});

test('a saved top bar widget is dropped once its instance no longer exists', () => {
  const saved = [`right:${widgetLayoutId(ID)}`, 'left:clock'];
  const kept = normalizePanelLayout(saved, [widgetLayoutId(ID)]);
  const dropped = normalizePanelLayout(saved, []);
  assert.ok(kept.some(e => e === `right:${widgetLayoutId(ID)}`));
  assert.ok(!dropped.some(e => e.includes('widget-')));
});

test('instances on the top bar are read and keep their monitor', () => {
  const [instance] = readWidgetInstances(JSON.stringify([{ id: ID, widget: 'battery-bar', target: 'topbar', monitor: 'DP-1',
    column: 0, row: 0, columns: 7, rows: 4, locked: false, foreground: false, enabled: true, dockSize: 0, config: {} }]));
  assert.equal(instance.target, 'topbar');
  assert.equal(instance.monitor, 'DP-1');
});

test('the top bar is a known target', () => {
  assert.deepEqual([...WIDGET_TARGETS], ['desktop', 'dock', 'topbar']);
});

test('a top bar widget needs one topbar capture', () => {
  const manifest = { apiVersion: 1, id: 'b', name: 'B', version: '1.0.0', requires: { 'g-os': '>=2' }, preview: 'p.png', targets: ['topbar'] };
  assert.deepEqual(requiredPreviewKeys(manifest), ['topbar']);
  assert.deepEqual(missingPreviews(manifest), ['topbar']);
  assert.deepEqual(missingPreviews({ ...manifest, previews: { topbar: 'assets/previews/topbar.png' } }), []);
});
