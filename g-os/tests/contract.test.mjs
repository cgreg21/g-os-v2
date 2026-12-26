import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkCompatibility, dockLength, G_OS_VERSION, manifestFiles, validateWidgetManifest } from '../dist/widget-system/models/contract.js';
import { manifest } from './support/widgets.mjs';

test('G_OS_VERSION matches package.json', () => {
  assert.equal(G_OS_VERSION, JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
});

test('accepts a g-os 2 manifest', () => {
  assert.deepEqual(validateWidgetManifest(manifest()), []);
});

test('requires version and requires.g-os on top of the g-os 1 rules', () => {
  const { version, requires, ...v1 } = manifest();
  const errors = validateWidgetManifest(v1);
  assert.equal(errors.length, 2);
  assert.match(errors.join('\n'), /"version"/);
  assert.match(errors.join('\n'), /"requires"/);
  assert.match(validateWidgetManifest(manifest({ requires: { 'g-os': 'latest' } })).join(), /requires.g-os/);
  assert.notDeepEqual(validateWidgetManifest(manifest({ id: 'Clock' })), []);
});

test('checks the host version and the contract version', () => {
  assert.deepEqual(checkCompatibility(manifest(), '2.0.0-alpha.0'), { compatible: true });
  assert.deepEqual(checkCompatibility(manifest(), '2.4.0'), { compatible: true });
  assert.equal(checkCompatibility(manifest(), '3.0.0').compatible, false);
  assert.equal(checkCompatibility(manifest({ apiVersion: 2 }), '2.4.0').compatible, false);
});

test('validates the Widget Simple format with the g-os 1 rules', () => {
  const simple = { apiVersion: 1, id: 'counter', name: 'Compteur', language: 'simple', version: '1.0.0',
    requires: { 'g-os': '>=2.0.0-alpha.0 <3.0.0' }, targets: ['desktop'], elements: [{ type: 'text', text: 'Hello' }] };
  assert.deepEqual(validateWidgetManifest(simple), []);
  assert.match(validateWidgetManifest({ ...simple, entry: 'widget.js' }).join(), /entry/);
  assert.match(validateWidgetManifest({ ...simple, configuration: [{ key: 'shadow', title: 'x', type: 'text' }] }).join(), /shadow/);
  assert.match(validateWidgetManifest({ ...simple, language: 'python' }).join(), /language/);
  assert.match(validateWidgetManifest({ ...simple, language: 'flux' }).join(), /language/);
});

test('a widget chooses its length in the Dock, within limits', () => {
  assert.equal(dockLength(undefined, false), 2.5);
  assert.equal(dockLength({ dockLength: 3.5 }, false), 3.5);
  assert.equal(dockLength({ dockLength: 3.5 }, true), 1);
  assert.deepEqual([1, 40, 'x'].map((value) => dockLength({ dockLength: value }, false)), [2, 5, 2.5]);
});

test('the choices of an option can be shown as pictures, which belong to the package', () => {
  const faces = pictures => manifest({ configuration: [{ key: 'face', title: 'Cadran', type: 'select', default: 'a', choices: ['a', 'b'], pictures }] });
  assert.deepEqual(validateWidgetManifest(faces(['assets/a.png', 'assets/b.png'])), []);
  for (const wrong of [['assets/a.png'], ['assets/a.png', '../b.png'], 'assets/a.png'])
    assert.ok(validateWidgetManifest(faces(wrong)).some(error => error.includes('images invalides')), JSON.stringify(wrong));
  const added = (collection, when = ['a']) => validateWidgetManifest(manifest({ configuration: [
    { key: 'face', title: 'Cadran', type: 'select', default: 'a', choices: ['a'], pictures: ['assets/a.png'], collection },
    { key: 'info', title: 'Info', type: 'switch', when: { face: when } }] }));
  assert.deepEqual(added({ folder: 'faces', file: 'face.json', options: { info: 'slots.top' } }), []);
  for (const wrong of [{ folder: '../faces', file: 'face.json' }, { folder: 'widgets', file: 'face.json' }, { folder: 'faces', file: 'face.js' }, { folder: 'faces', file: 'face.json', options: { other: 'x' } }, 'faces'])
    assert.ok(added(wrong).some(error => error.includes('"collection" invalide')), JSON.stringify(wrong));
  const files = manifestFiles(faces(['assets/a.png', 'assets/b.png']));
  assert.ok(files.includes('widget.js') && files.includes('assets/a.png') && files.includes('assets/b.png'));
});
