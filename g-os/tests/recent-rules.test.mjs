// Rules moved out of components and services in the last refactor: they run here without GNOME.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarDayStyle, calendarMonthTitle } from '../dist/panel/services/calendar-text.js';
import { folderPreviewLayout } from '../dist/dock/models/folder-preview.js';
import { DEFAULT_FOLDER_PRESENTATION } from '../dist/common/models/app-folders.js';
import { previewRow } from '../dist/dock/services/window-preview-rows.js';
import { collapsibleItems, setCollapsedItem } from '../dist/prefs/services/panel-collapse-items.js';
import { catalogDescription, catalogIcon, monitorsWithSaved, placementText } from '../dist/prefs/models/widget-manager-text.js';
import { instanceChanges } from '../dist/prefs/models/instance-changes.js';
import { storeFolderViewOptions } from '../dist/prefs/models/folder-view-store.js';
import { drawProgress, drawRing, drawSparkline } from '../dist/widget-system/services/chart-drawing.js';
import { regular } from '../dist/widget-system/services/regular-icon.js';

test('a calendar day carries the Shell classes, edge classes on the first row and column', () => {
  const day = { date: new Date(2026, 0, 1), today: false, otherMonth: true, weekend: false };
  assert.equal(calendarDayStyle(day, 0, 0), 'calendar-day-left calendar-day-top calendar-day calendar-weekday calendar-other-month');
  const today = { ...day, today: true, otherMonth: false, weekend: true };
  assert.equal(calendarDayStyle(today, 3, 2), 'calendar-day calendar-weekend calendar-today');
});

test('the month title gives the year only when it is not the current one', () => {
  const today = new Date(2026, 4, 17);
  assert.equal(calendarMonthTitle(new Date(2026, 7, 1), today, 'en-US'), 'August');
  assert.equal(calendarMonthTitle(new Date(2025, 7, 1), today, 'en-US'), 'August 2025');
});

test('folder preview shows the first four icons, two by two, as before', () => {
  const grid = { ...DEFAULT_FOLDER_PRESENTATION };
  assert.deepEqual(folderPreviewLayout([], grid, 48).cells, []);
  const layout = folderPreviewLayout(['a', 'b', 'c', 'd', 'e', null], grid, 48);
  assert.deepEqual(layout.cells.map(cell => cell.gicon), ['a', 'b', 'c', 'd']);
  assert.deepEqual(layout.cells.map(cell => [cell.x, cell.y, cell.size]), [[2, 2, 20], [26, 2, 20], [2, 26, 20], [26, 26, 20]]);
  assert.deepEqual([layout.width, layout.height], [48, 48]);
  assert.equal(folderPreviewLayout(['x'], grid, 48).cells.length, 1);
});

test('a window row scales its clone to the full width of the preview, at the window ratio', () => {
  const window = {
    get_compositor_private: () => ({ get_size: () => [400, 200] }),
    get_frame_rect: () => ({ width: 400, height: 200 }),
    get_title: () => 'Terminal',
  };
  const row = previewRow(3, window, 200, 200);
  assert.equal(row.id, 3);
  assert.equal(row.title, 'Terminal');
  assert.equal(row.hasSource, true);
  assert.equal(row.scale, 0.5);
  assert.equal(row.cloneX, 0);
  assert.equal(row.cloneY, 0);
  assert.equal(row.viewportHeight, 100);
  const tall = previewRow(1, { get_compositor_private: () => ({ get_size: () => [100, 400] }) }, 200, 200);
  assert.equal(tall.viewportHeight, 200);
  const untitled = previewRow(0, { get_title: () => '' }, 100, 100);
  assert.equal(untitled.title, 'Fenêtre');
  assert.equal(untitled.hasSource, false);
});

test('collapsible items list the g-os indicators and the detected ones; those before the arrow are selected', () => {
  const items = collapsibleItems([], {});
  assert.ok(items.length > 0);
  assert.ok(items.every(item => item.selected === false));
  const placed = collapsibleItems(['right:sound', 'right:tray-app', 'right:widget-gone', 'right:collapse', 'right:wifi'], { 'tray-app': 'Appli' });
  assert.deepEqual(placed.filter(item => item.selected).map(item => item.title), ['Son', 'Appli']);
});

test('toggling a collapsible item places it before or after the arrow, and does nothing when read-only', () => {
  const m = { s: { 'panel-layout': [] }, writable: () => true };
  const selected = () => collapsibleItems(m.s['panel-layout'], {}).filter(item => item.selected).map(item => item.id);
  setCollapsedItem(m, 'panel-layout', 'wifi', true);
  setCollapsedItem(m, 'panel-layout', 'wifi', true);
  setCollapsedItem(m, 'panel-layout', 'sound', true);
  assert.deepEqual(selected(), ['wifi', 'sound']);
  setCollapsedItem(m, 'panel-layout', 'wifi', false);
  assert.deepEqual(selected(), ['sound']);
  const locked = { s: { 'panel-layout': [] }, writable: () => false };
  setCollapsedItem(locked, 'panel-layout', 'wifi', true);
  assert.deepEqual(locked.s['panel-layout'], []);
});

test('monitors add disconnected ones that still hold widgets, once', () => {
  const live = [{ id: 'DP-1', name: 'Dell' }];
  assert.deepEqual(monitorsWithSaved(live, ['DP-1', 'HDMI-2'], null).map(m => m.id), ['DP-1', 'HDMI-2']);
  assert.deepEqual(monitorsWithSaved(live, [], 'HDMI-3').map(m => m.name), ['Dell', 'HDMI-3 (déconnecté)']);
  assert.equal(live.length, 1, 'the live list is not changed');
});

test('a widget placement reads its cell on the desktop and its size in the Dock', () => {
  const instance = { column: 2, row: 4, columns: 3, rows: 2, dockSize: 1 };
  assert.equal(placementText(instance, 'desktop'), '3 × 2 cases · colonne 2, ligne 4');
  assert.equal(placementText(instance, 'dock'), 'Format carré');
  assert.equal(placementText({ ...instance, dockSize: 0 }, 'dock'), 'Format large');
});

test('catalog entries mark imported widgets with their version, and drop the symbolic suffix of their icon', () => {
  const entry = { origin: 'user', manifest: { description: 'Notes', version: '1.2', icon: 'accessories-text-editor-symbolic' } };
  assert.equal(catalogDescription(entry), 'Notes Importé, version 1.2.');
  assert.equal(catalogIcon(entry), 'accessories-text-editor');
  assert.equal(catalogIcon({ origin: 'bundled', manifest: { icon: '' } }), 'applications-utilities');
});

test('an instance form saves its screen and cell on the desktop, and its Dock size in the Dock', () => {
  const instance = { id: 'w', monitor: 'DP-1', column: 0, row: 0, columns: 1, rows: 1, dockSize: 0 };
  const numbers = { column: 3, row: 4, columns: 5, rows: 6, dockSize: 1 };
  const rest = { locked: true, foreground: false, config: { a: 1 } };
  const desktop = instanceChanges('desktop', [{ id: 'DP-1' }, { id: 'HDMI-2' }], 1, instance, numbers, rest);
  assert.deepEqual(desktop, { column: 3, row: 4, columns: 5, rows: 6, monitor: 'HDMI-2', locked: true, foreground: false, config: { a: 1 } });
  // The form shows the place on the present area: it is saved with it, and only when it was changed.
  const here = { ...instance, areaWidth: 1500, areaHeight: 900 };
  const { areaWidth, areaHeight } = instanceChanges('desktop', [], 0, here, numbers, rest);
  assert.deepEqual([areaWidth, areaHeight], [1500, 900]);
  assert.equal('column' in instanceChanges('desktop', [], 0, here, { ...numbers, column: 0, row: 0 }, rest), false);
  const dock = instanceChanges('dock', [], 0, instance, numbers, rest);
  assert.equal(dock.dockSize, 1);
  assert.equal(dock.monitor, '*');
  assert.equal(dock.column, undefined);
});

test('folder view options save the changed views without the excluded ones, and reset removes them', () => {
  const settings = { 'dock-view-options': { 'folder:x:pile': { old: 1 }, 'folder:x:arc': { spacing: 4 }, 'folder:y:arc': { spacing: 5 } } };
  const m = { s: settings };
  storeFolderViewOptions(m, 'folder:x', 'save', { pile: { 'text-size': 12, 'files-only': 1 }, liste: { width: 300 } }, ['files-only']);
  // A view that was not changed keeps following the defaults, or its own options.
  assert.deepEqual(settings['dock-view-options'],
    { 'folder:x:pile': { 'text-size': 12 }, 'folder:x:liste': { width: 300 }, 'folder:x:arc': { spacing: 4 }, 'folder:y:arc': { spacing: 5 } });
  storeFolderViewOptions(m, 'folder:x', 'reset', {}, []);
  assert.deepEqual(settings['dock-view-options'], { 'folder:y:arc': { spacing: 5 } });
});

test('the charts have the color of the text, to be read on any card', () => {
  const area = { get_stage: () => ({}), get_theme_node: () => ({ get_foreground_color: () => ({ red: 255, green: 0, blue: 51, alpha: 255 }) }) };
  for (const draw of [drawRing(40), drawSparkline([10, 60]), drawProgress(0.4)]) {
    const colors = [];
    const context = new Proxy({}, { get: (_target, name) => (...values) => { if (name === 'setSourceRGBA') colors.push(values.slice(0, 3)); } });
    draw(context, 80, 80, area);
    assert.equal(colors.length, 2);
    for (const color of colors) assert.deepEqual(color, [1, 0, 0.2]);
    // An area that leaves the stage has no theme to ask.
    assert.doesNotThrow(() => draw(context, 80, 80, { get_stage: () => null }));
  }
});

test('widget icons drop the symbolic suffix', () => {
  assert.equal(regular('weather-clear-symbolic'), 'weather-clear');
  assert.equal(regular('folder'), 'folder');
});

test('the preferences tell which widgets are in a stack', () => {
  const instance = { columns: 4, rows: 2, column: 1, row: 3 };
  assert.equal(placementText(instance, 'desktop', 2), 'Pile de 2 · 4 × 2 cases · colonne 1, ligne 3');
  assert.equal(placementText(instance, 'desktop', 1), '4 × 2 cases · colonne 1, ligne 3');
});
