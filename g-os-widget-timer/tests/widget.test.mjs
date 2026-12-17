import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkGosWidgetPackage, packageGosWidget } from 'gnome-extension-framework/scripts/package-gos-widget.mjs';

const read = (name) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));

test('package.json and widget.json have the same version', () => {
  assert.equal(read('widget.json').version, read('package.json').version);
});

test('widget.json declares the g-os versions it supports', () => {
  assert.match(read('widget.json').requires['g-os'], /\d+\.\d+\.\d+/);
});

test('the compiled module exports create(context)', () => {
  const source = readFileSync(new URL('../dist/widget.js', import.meta.url), 'utf8');
  assert.match(source, /export function create\(context\)/);
  assert.doesNotMatch(source, /from '\.\.\//, 'un widget independant ne doit rien importer de g-os');
});

test('the staged package can be imported by g-os', async () => {
  const stage = await packageGosWidget({ project: new URL('..', import.meta.url).pathname });
  assert.deepEqual(await checkGosWidgetPackage(stage), []);
});
