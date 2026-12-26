import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { duplicateWidgetInstance, nextWidgetGridCell } from '../dist/widget-system/models/free-cell.js';
import {
  WIDGET_APPEARANCE_FIELDS, readWidgetInstances, readWidgetState, removeWidgetState,
  widgetConfiguration, widgetFields, widgetGridPlacement, widgetMinimumSize, withThemeCard, writeWidgetState,
} from '../dist/widget-system/models/instances.js';

const desktop = (overrides = {}) => ({ id: 'a', widget: 'clock', target: 'desktop', monitor: 'DP-1', column: 0, row: 0,
  columns: 4, rows: 3, locked: false, foreground: false, enabled: true, dockSize: 0, config: {}, ...overrides });

test('reads g-os 1 instances, drops invalid ones and clamps sizes', () => {
  const instances = readWidgetInstances(JSON.stringify([
    desktop({ columns: 99, row: -3 }),
    desktop({ id: 'a' }),
    { id: 'b', widget: 'Clock', target: 'desktop', monitor: 'x' },
    { id: 'c', widget: 'media', target: 'dock', monitor: 'DP-2', dockSize: 1 },
  ]));
  assert.deepEqual(instances.map(({ id }) => id), ['a', 'c']);
  assert.equal(instances[0].columns, 40);
  assert.equal(instances[0].row, 0);
  assert.equal(instances[1].monitor, '*');
  assert.equal(instances[1].dockSize, 1);
  assert.deepEqual(readWidgetInstances('not json'), []);
});

test('configuration adds the appearance fields and applies defaults and bounds', () => {
  const fields = [
    { key: 'format', title: 'Format', type: 'select', choices: ['Systeme', '24 h'], default: 'Systeme' },
    { key: 'step', title: 'Pas', type: 'number', min: 1, max: 10, default: 1 },
  ];
  assert.deepEqual(widgetConfiguration(fields, { format: '24 h', step: 99 }),
    { format: '24 h', step: 10, 'background-style': 'theme', 'background-color': '#3978c880', 'adaptive-colors': 'Choisies', border: true, shadow: 'soft',
      'text-shadow': false, 'text-glass': false, 'text-glass-radius': 12, 'text-glass-tint': 60, 'icon-shadow': false });
  assert.equal(widgetConfiguration([], { 'background-style': 'solid' })['background-style'], 'custom');
  assert.equal(widgetConfiguration([], { 'background-style': 'dynamic' })['background-style'], 'custom');
  assert.equal(widgetConfiguration([], { 'background-style': 'auto' })['background-style'], 'theme');
});

test('the settings of a widget only hold what has an effect', () => {
  const keys = (manifest, target) => widgetFields(manifest, target).map(({ key }) => key);
  assert.ok(keys({ configuration: [{ key: 'format', title: 'Format', type: 'text' }] }, 'desktop').includes('format'));
  assert.ok(keys(undefined, 'desktop').includes('border'), 'the border of the card, on the desktop');
  assert.ok(!keys(undefined, 'dock').includes('border'), 'there is none in the Dock');
  assert.ok(!keys({ border: false }, 'desktop').includes('border'), 'nor on a card without one');
  assert.ok(keys(undefined, 'desktop').includes('text-glass') && !keys(undefined, 'topbar').includes('text-glass'), 'frosted texts, on the desktop');
  assert.ok(!keys({ textGlass: false }, 'desktop').some((key) => key.startsWith('text-glass')), 'but not where the widget has its own');
});

test('state is stored per instance and limited to 16 KiB', () => {
  let text = writeWidgetState('{}', 'a', { count: 1 });
  text = writeWidgetState(text, 'b', { count: 2 });
  assert.deepEqual(readWidgetState(text, 'a'), { count: 1 });
  assert.throws(() => writeWidgetState(text, 'a', { big: 'x'.repeat(17000) }), /volumineux/);
  assert.deepEqual(JSON.parse(removeWidgetState(text, 'a')), { b: { count: 2 } });
  assert.equal(removeWidgetState(text, 'missing'), undefined);
});

test('grid placement, minimum size and free cells', () => {
  const area = { x: 100, y: 50, width: 320, height: 160 };
  assert.deepEqual(widgetGridPlacement(desktop({ column: 9, row: 1 }), area, 32), { x: 100 + 192, y: 50 + 32, width: 128, height: 96 });
  assert.equal(widgetMinimumSize(desktop({ columns: 1 }), { width: 200 }, 32).columns, 7);
  const instances = [desktop()];
  assert.deepEqual(nextWidgetGridCell(instances, 'DP-1', 4, 3, 32, 320, 160), { column: 4, row: 0, areaWidth: 320, areaHeight: 160 });
  const copy = duplicateWidgetInstance(desktop({ locked: true }), instances, [{ id: 'DP-1', width: 320, height: 160 }], 32, 'b');
  assert.equal(copy.id, 'b');
  assert.equal(copy.locked, false);
  assert.equal(copy.column, 4);
});

test('every choice of widget shadow has its style', () => {
  const css = readFileSync(new URL('../stylesheet.css', import.meta.url), 'utf8');
  for (const choice of WIDGET_APPEARANCE_FIELDS.find(({ key }) => key === 'shadow').choices)
    assert.match(css, new RegExp(`\\.g-os-widget-shadow-${choice} \\{ box-shadow: `));
});

test('the theme draws a card only around the options that ask for one', () => {
  const clock = { themeCard: { face: 'classic' } };
  const themed = { face: 'classic', 'background-style': 'theme' };
  assert.equal(withThemeCard(clock, themed), themed);
  assert.equal(withThemeCard(undefined, themed), themed);
  assert.equal(withThemeCard(clock, { face: 'diver', 'background-style': 'theme' })['background-style'], 'transparent');
  const chosen = { face: 'diver', 'background-style': 'color' };
  assert.equal(withThemeCard(clock, chosen), chosen);
});
