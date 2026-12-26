import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { addedRevision, collectionFolders, withCollections } from '../dist/widget-system/models/collections.js';
import { widgetConfiguration } from '../dist/widget-system/models/instances.js';
import { nodeFileSystem } from '../scripts/node-file-system.mjs';
import { manifest, temporaryDirectory } from './support/widgets.mjs';

const configuration = [
  { key: 'face', title: 'Cadran', type: 'select', default: 'classic', choices: ['classic'], labels: ['Classique'], pictures: ['assets/classic.png'],
    collection: { folder: 'faces', file: 'face.json', options: { 'info-top': 'slots.top' } } },
  { key: 'info-top', title: 'En haut', type: 'switch', when: { face: ['classic'] } },
];
const packages = { entries: new Map([['clock', { manifest: manifest({ configuration }), directory: '/w', origin: 'bundled' }],
  ['notes', { manifest: manifest({ id: 'notes' }), directory: '/n', origin: 'bundled' }]]), errors: [] };

function setUp() {
  const root = temporaryDirectory();
  const roots = { data: join(root, 'data'), cache: join(root, 'cache') };
  const add = (id, files) => {
    mkdirSync(join(roots.data, 'faces', id), { recursive: true });
    for (const [name, text] of Object.entries(files)) writeFileSync(join(roots.data, 'faces', id, name), text);
  };
  const read = () => withCollections(packages, nodeFileSystem, roots).entries.get('clock');
  return { root, roots, add, read };
}

test('without anything added, a widget keeps the choices of its package', () => {
  const { read } = setUp();
  assert.deepEqual(read().manifest.configuration, configuration);
  assert.deepEqual(collectionFolders(packages), ['faces']);
});

test('what the user adds comes after, by name, with its picture and the options it has a use for', () => {
  const { roots, add, read } = setUp();
  add('b', { 'face.json': '{"name":"Zèbre","slots":{"top":{}}}', 'preview.png': '' });
  add('a', { 'face.json': '{"name":"Écorce"}' });
  mkdirSync(join(roots.cache, 'faces'), { recursive: true });
  writeFileSync(join(roots.cache, 'faces', 'a.png'), '');
  const [face, info] = read().manifest.configuration;
  assert.deepEqual(face.choices, ['classic', 'user:a', 'user:b']);
  assert.deepEqual(face.labels, ['Classique', 'Écorce', 'Zèbre']);
  assert.deepEqual(face.pictures, ['assets/classic.png', join(roots.cache, 'faces', 'a.png'), join(roots.data, 'faces', 'b', 'preview.png')]);
  assert.deepEqual(info.when, { face: ['classic', 'user:b'] });
  assert.equal(widgetConfiguration(read().manifest.configuration, { face: 'user:b' }).face, 'user:b');
  assert.equal(widgetConfiguration(configuration, { face: 'user:b' }).face, 'classic');
});

test('a file that cannot be read stays in the list, for the widget to tell why; what is no choice is left out', () => {
  const { root, roots, add, read } = setUp();
  add('broken', { 'face.json': '{"name":' });
  add('empty', {});
  add('.hidden', { 'face.json': '{}' });
  mkdirSync(join(root, 'elsewhere'));
  writeFileSync(join(root, 'elsewhere', 'face.json'), '{}');
  symlinkSync(join(root, 'elsewhere'), join(roots.data, 'faces', 'link'));
  const [face] = read().manifest.configuration;
  assert.deepEqual([face.choices, face.labels, face.pictures], [['classic', 'user:broken'], ['Classique', 'broken'], ['assets/classic.png', '']]);
});

test('only the widgets that show a choice change with its files', () => {
  const { roots, add, read } = setUp();
  add('a', { 'face.json': '{"name":"A"}' });
  add('b', { 'face.json': '{"name":"B"}' });
  const revisions = () => ['user:a', 'user:b', 'classic'].map((face) => addedRevision(read(), { face }));
  const before = revisions();
  add('a', { 'face.json': '{"name":"A, plus long"}' });
  const after = revisions();
  assert.notEqual(after[0], before[0]);
  assert.deepEqual(after.slice(1), before.slice(1));
  assert.equal(after[2], '');
  rmSync(join(roots.data, 'faces', 'b'), { recursive: true });
  assert.equal(revisions()[1], '');
});
