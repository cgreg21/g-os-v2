// The presentation of application folders: stored values are checked, and every layout places its icons inside its box.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FOLDER_PRESENTATION, readAppFolders, readFolderPresentation } from '../dist/common/models/app-folders.js';
import { folderPreviewLayout } from '../dist/dock/models/folder-preview.js';

const settingsWith = (folders) => ({
  get_string: () => JSON.stringify(folders),
  is_writable: () => true,
  set_string: () => true,
  get_value: () => ({ deep_unpack: () => ({}) }),
});

test('a folder stored without presentation keeps the default one', () => {
  const [folder] = readAppFolders(settingsWith([{ id: 'work', name: 'Travail', apps: ['a.desktop'], icon: '', view: -1 }]));
  assert.deepEqual(folder.presentation, DEFAULT_FOLDER_PRESENTATION);
});

test('out-of-range or wrong presentation values fall back to the defaults', () => {
  const presentation = readFolderPresentation({ count: 5, layout: 7, background: 'tile', cellSize: 500, shadow: 'yes', activity: 2, hover: -1 });
  assert.deepEqual(presentation, { ...DEFAULT_FOLDER_PRESENTATION, activity: 2 });
  assert.deepEqual(readFolderPresentation({ count: 9, layout: 2, shadow: true, badge: true, cellSize: 24 }),
    { ...DEFAULT_FOLDER_PRESENTATION, count: 9, layout: 2, shadow: true, badge: true, cellSize: 24 });
});

test('the grid takes the count, the columns and the preview size from the presentation', () => {
  const icons = ['a', 'b', 'c', 'd', 'e', 'f'];
  const six = folderPreviewLayout(icons, { ...DEFAULT_FOLDER_PRESENTATION, count: 6 }, 48);
  assert.equal(six.cells.length, 6);
  assert.deepEqual(six.cells.map(cell => [cell.x, cell.y]), [[2, 10], [18, 10], [34, 10], [2, 26], [18, 26], [34, 26]]);
  assert.deepEqual([six.width, six.height], [48, 48]);
  const one = folderPreviewLayout(['a', 'b'], { ...DEFAULT_FOLDER_PRESENTATION, count: 1 }, 48);
  assert.deepEqual(one.cells.map(cell => cell.size), [44]);
});

test('fewer applications than the grid holds are centred in it', () => {
  const positions = icons => folderPreviewLayout(icons, DEFAULT_FOLDER_PRESENTATION, 48).cells.map(cell => [cell.x, cell.y]);
  assert.equal(DEFAULT_FOLDER_PRESENTATION.count, 4);
  assert.deepEqual(positions(['a']), [[14, 14]]);
  assert.deepEqual(positions(['a', 'b']), [[2, 14], [26, 14]]);
  assert.deepEqual(positions(['a', 'b', 'c']), [[2, 2], [26, 2], [2, 26]]);
});

test('the offset stack overlaps up to three icons inside the Dock icon size', () => {
  const layout = folderPreviewLayout(['a', 'b', 'c', 'd'], { ...DEFAULT_FOLDER_PRESENTATION, layout: 1 }, 48);
  assert.equal(layout.cells.length, 3);
  assert.equal(new Set(layout.cells.map(cell => cell.y)).size, 1);
  for (const cell of layout.cells) {
    assert.ok(cell.x >= 0 && cell.x + cell.size <= layout.width);
  }
  assert.equal(layout.cells[0].x, 0);
  assert.equal(layout.cells.at(-1).x + layout.cells.at(-1).size, 48);
});

test('the mosaic puts one large icon beside up to three small ones, all inside the box', () => {
  const layout = folderPreviewLayout(['a', 'b', 'c', 'd', 'e'], { ...DEFAULT_FOLDER_PRESENTATION, layout: 2 }, 48);
  assert.equal(layout.cells.length, 4);
  assert.deepEqual(layout.cells[0], { key: 0, gicon: 'a', size: 29, x: 2, y: 2 });
  for (const cell of layout.cells) {
    assert.ok(cell.x >= 0 && cell.y >= 0, 'inside the top left corner');
    assert.ok(cell.x + cell.size <= 48 && cell.y + cell.size <= 48, 'inside the box');
  }
});
