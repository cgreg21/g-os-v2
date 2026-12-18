// Rules moved out of components and services in the last refactor: they run here without GNOME.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarDayStyle, calendarMonthTitle } from '../dist/panel/services/calendar-text.js';
import { folderPreviewRows } from '../dist/dock/services/folder-preview.js';
import { previewRow } from '../dist/dock/services/window-preview-rows.js';
import { collapsibleItems, setCollapsedItem } from '../dist/prefs/services/panel-collapse-items.js';
import { catalogDescription, catalogIcon, monitorsWithSaved, placementText } from '../dist/prefs/models/widget-manager-text.js';
import { instanceChanges } from '../dist/prefs/models/instance-changes.js';
import { storeFolderViewOptions } from '../dist/prefs/models/folder-view-store.js';
import { foreground } from '../dist/widget-system/services/chart-colors.js';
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

test('folder preview shows the first four icons, two by two', () => {
  assert.deepEqual(folderPreviewRows([]), []);
  const icons = ['a', 'b', 'c', 'd', 'e', null];
  const rows = folderPreviewRows(icons);
  assert.deepEqual(rows.map(row => row.key), [0, 2]);
  assert.deepEqual(rows[0].cells.map(cell => cell.gicon), ['a', 'b']);
  assert.deepEqual(rows[1].cells.map(cell => cell.gicon), ['c', 'd']);
  assert.deepEqual(folderPreviewRows(['x']).map(row => row.cells.length), [1]);
});

test('a window row scales its clone into the preview and centres it', () => {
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
  assert.equal(row.cloneY, 50);
  const untitled = previewRow(0, { get_title: () => '' }, 100, 100);
  assert.equal(untitled.title, 'Fenêtre');
  assert.equal(untitled.hasSource, false);
});

test('collapsible items list the g-os indicators and the detected ones, with the selection', () => {
  const items = collapsibleItems([], {});
  assert.ok(items.length > 0);
  assert.ok(items.every(item => item.selected === false));
  const first = items[0].id;
  assert.equal(collapsibleItems([first], {})[0].selected, true);
});

test('toggling a collapsible item adds it once or removes it, and does nothing when read-only', () => {
  const settings = { 'panel-collapse-items': ['a'] };
  const m = { s: settings, writable: () => true };
  setCollapsedItem(m, 'panel-collapse-items', 'b', true);
  setCollapsedItem(m, 'panel-collapse-items', 'b', true);
  assert.deepEqual(settings['panel-collapse-items'], ['a', 'b']);
  setCollapsedItem(m, 'panel-collapse-items', 'a', false);
  assert.deepEqual(settings['panel-collapse-items'], ['b']);
  const locked = { s: { 'panel-collapse-items': ['a'] }, writable: () => false };
  setCollapsedItem(locked, 'panel-collapse-items', 'b', true);
  assert.deepEqual(locked.s['panel-collapse-items'], ['a']);
});

test('monitors add disconnected ones that still hold widgets, once', () => {
  const live = [{ id: 'DP-1', name: 'Dell' }];
  assert.deepEqual(monitorsWithSaved(live, ['DP-1', 'HDMI-2'], null).map(m => m.id), ['DP-1', 'HDMI-2']);
  assert.deepEqual(monitorsWithSaved(live, [], 'HDMI-3').map(m => m.name), ['Dell', 'HDMI-3 (deconnecte)']);
  assert.equal(live.length, 1, 'the live list is not changed');
});

test('a widget placement reads its cell on the desktop and its size in the Dock', () => {
  const instance = { column: 2, row: 4, columns: 3, rows: 2, dockSize: 1 };
  assert.equal(placementText(instance, 'desktop'), 'Colonne 2, ligne 4 - 3x2');
  assert.equal(placementText(instance, 'dock'), '1x1');
  assert.equal(placementText({ ...instance, dockSize: 0 }, 'dock'), 'Large');
});

test('catalog entries show their version, mark imported widgets, and drop the symbolic suffix of their icon', () => {
  const entry = { origin: 'user', manifest: { description: 'Notes', version: '1.2', icon: 'accessories-text-editor-symbolic' } };
  assert.equal(catalogDescription(entry), 'Notes — 1.2 (importe)');
  assert.equal(catalogIcon(entry), 'accessories-text-editor');
  assert.equal(catalogIcon({ origin: 'bundled', manifest: { icon: '' } }), 'applications-utilities');
});

test('an instance form saves its screen and cell on the desktop, and its Dock size in the Dock', () => {
  const instance = { id: 'w', monitor: 'DP-1', column: 0, row: 0, columns: 1, rows: 1, dockSize: 0 };
  const numbers = { column: 3, row: 4, columns: 5, rows: 6, dockSize: 1 };
  const rest = { locked: true, foreground: false, config: { a: 1 } };
  const desktop = instanceChanges('desktop', [{ id: 'DP-1' }, { id: 'HDMI-2' }], 1, instance, numbers, rest);
  assert.deepEqual(desktop, { column: 3, row: 4, columns: 5, rows: 6, monitor: 'HDMI-2', locked: true, foreground: false, config: { a: 1 } });
  const dock = instanceChanges('dock', [], 0, instance, numbers, rest);
  assert.equal(dock.dockSize, 1);
  assert.equal(dock.monitor, '*');
  assert.equal(dock.column, undefined);
});

test('folder view options save the shown values without the excluded ones, and reset removes them', () => {
  const settings = { 'dock-view-options': { 'folder:x:pile': { old: 1 } } };
  const m = { s: settings };
  const shown = view => ({ 'text-size': 12, 'files-only': 1, view: view === 'pile' ? 1 : 2 });
  storeFolderViewOptions(m, 'folder:x', 'save', shown, ['files-only']);
  assert.deepEqual(settings['dock-view-options']['folder:x:pile'], { 'text-size': 12, view: 1 });
  assert.deepEqual(settings['dock-view-options']['folder:x:grille'], { 'text-size': 12, view: 2 });
  storeFolderViewOptions(m, 'folder:x', 'reset', shown, []);
  assert.equal('folder:x:pile' in settings['dock-view-options'], false);
  assert.equal('folder:x:grille' in settings['dock-view-options'], false);
});

test('a foreground colour comes from the theme node, or from the fallback', () => {
  const themed = { get_theme_node: () => ({ get_foreground_color: () => ({ red: 255, green: 0, blue: 51, alpha: 255 }) }) };
  assert.deepEqual(foreground(themed, [0, 0, 0]), [1, 0, 0.2, 1]);
  assert.deepEqual(foreground({}, [0.3, 0.6, 0.4]), [0.3, 0.6, 0.4, 1]);
});

test('widget icons drop the symbolic suffix', () => {
  assert.equal(regular('weather-clear-symbolic'), 'weather-clear');
  assert.equal(regular('folder'), 'folder');
});
