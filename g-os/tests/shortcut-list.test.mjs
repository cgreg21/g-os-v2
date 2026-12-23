import assert from 'node:assert/strict';
import test from 'node:test';
import { inColumns, keysOf, shortcutGroups } from '../src/shortcuts-help/models/shortcut-list.ts';

test('a shortcut is written as on the keyboard', () => {
  assert.deepEqual(keysOf('<Shift><Super>Left'), ['Super', 'Maj', '←']);
  assert.deepEqual(keysOf('<Primary><Alt>t'), ['Ctrl', 'Alt', 'T']);
  assert.deepEqual(keysOf('<Super>F5'), ['Super', 'F5']);
  assert.equal(keysOf(''), null);
  assert.equal(keysOf('XF86HomePage'), null);
});

test('a shortcut is listed once, under the name of what it does', () => {
  const gnome = { 'close': ['<Alt>F4'], 'maximize': ['<Super>Up'], 'home': ['XF86Explorer', '<Super>e'] };
  const groups = shortcutGroups(
    [{ name: 'Moitié haute', accelerators: ['<Super>Up'] }, { name: 'Coupé', accelerators: [] }],
    [{ name: 'Mon script', accelerators: ['<Super>j'] }],
    (_schema, key) => gnome[key] ?? []);
  assert.deepEqual(groups.map(({ title, shortcuts }) => [title, shortcuts.map(({ name }) => name)]), [
    ['G-Os', ['Moitié haute']], ['Personnels', ['Mon script']], ['Fenêtres', ['Fermer']], ['Applications', ['Fichiers']],
  ]);
});

test('the columns have about the same height and keep every group', () => {
  const group = (title, size) => ({ title, shortcuts: Array(size).fill({ name: 'x', keys: ['X'] }) });
  const groups = [group('a', 9), group('b', 4), group('c', 3), group('d', 1)];
  assert.deepEqual(inColumns(groups, 2).map((column) => column.map(({ title }) => title)), [['a', 'd'], ['b', 'c']]);
  assert.deepEqual(inColumns(groups, 9).length, 4);
  assert.deepEqual(inColumns(groups, 0).length, 1);
});
