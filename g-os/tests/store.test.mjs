import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { WidgetStore } from '../dist/widget-system/models/store.js';
import { buildCatalog } from '../dist/widget-system/models/catalog.js';
import { nodeFileSystem } from '../scripts/node-file-system.mjs';
import { temporaryDirectory, writeWidget } from './support/widgets.mjs';

test('installs each version in its own folder and activates it', () => {
  const work = temporaryDirectory();
  const store = new WidgetStore(nodeFileSystem, join(work, 'store'));
  const installed = store.install(writeWidget(work));
  assert.equal(installed.directory, join(work, 'store', 'clock', '1.0.0'));
  assert.equal(existsSync(join(installed.directory, 'widget.js')), true);
  assert.deepEqual(JSON.parse(readFileSync(join(work, 'store', 'index.json'), 'utf8')).widgets, { clock: { active: '1.0.0' } });
  assert.deepEqual(store.list().widgets.map((widget) => widget.manifest.version), ['1.0.0']);
});

test('refuses to overwrite an installed version', () => {
  const work = temporaryDirectory();
  const store = new WidgetStore(nodeFileSystem, join(work, 'store'));
  store.install(writeWidget(work));
  assert.throws(() => store.install(writeWidget(work)), /deja installe/);
});

test('keeps the previous version for a rollback and removes older ones', () => {
  const work = temporaryDirectory();
  const store = new WidgetStore(nodeFileSystem, join(work, 'store'));
  for (const version of ['1.0.0', '1.1.0', '1.2.0']) store.install(writeWidget(work, { version }));
  assert.deepEqual(store.versions('clock'), ['1.1.0', '1.2.0']);
  store.activate('clock', '1.1.0');
  assert.equal(store.list().widgets[0].manifest.version, '1.1.0');
  store.uninstall('clock');
  assert.deepEqual(store.list().widgets, []);
  assert.equal(existsSync(join(work, 'store', 'clock')), false);
});

test('refuses links, missing files and invalid manifests', () => {
  const work = temporaryDirectory();
  const store = new WidgetStore(nodeFileSystem, join(work, 'store'));
  const linked = writeWidget(work, { id: 'linked' });
  symlinkSync('/etc/hostname', join(linked, 'assets-link'));
  assert.throws(() => store.install(linked), /liens symboliques/);
  assert.throws(() => store.install(writeWidget(work, { id: 'no-css', css: 'missing.css' })), /missing.css/);
  assert.throws(() => store.install(writeWidget(work, { id: 'no-version', version: undefined })), /"version"/);
  assert.equal(existsSync(join(work, 'store', 'linked')), false);
});

test('the catalog keeps the highest compatible version across bundled and user widgets', () => {
  const work = temporaryDirectory();
  const bundled = new WidgetStore(nodeFileSystem, join(work, 'bundled'));
  const user = new WidgetStore(nodeFileSystem, join(work, 'user'));
  bundled.install(writeWidget(join(work, 'b'), { version: '1.0.0' }));
  user.install(writeWidget(join(work, 'u'), { version: '1.3.0' }));
  user.install(writeWidget(join(work, 'u'), { id: 'future', version: '1.0.0', requires: { 'g-os': '>=3.0.0' } }));
  const catalog = buildCatalog([{ origin: 'bundled', store: bundled }, { origin: 'user', store: user }], '2.0.0');
  assert.equal(catalog.entries.get('clock').manifest.version, '1.3.0');
  assert.equal(catalog.entries.get('clock').origin, 'user');
  assert.equal(catalog.entries.has('future'), false);
  assert.match(catalog.errors.find((error) => error.id === 'future').message, />=3.0.0/);

  user.uninstall('clock');
  const fallback = buildCatalog([{ origin: 'bundled', store: bundled }, { origin: 'user', store: user }], '2.0.0');
  assert.equal(fallback.entries.get('clock').origin, 'bundled');
});
