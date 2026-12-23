import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { requiredPreviewKeys, missingPreviews } from '../dist/widget-system/models/previews.js';

const base = { apiVersion: 1, id: 'x', name: 'X', version: '1.0.0', requires: { 'g-os': '>=2' }, preview: 'preview.png' };

test('a desktop widget needs one capture per desktop size: its default and the extra sizes', () => {
  const manifest = { ...base, targets: ['desktop'], size: { columns: 7, rows: 4 }, sizes: { desktop: ['4x4', '14x8'] } };
  assert.deepEqual(requiredPreviewKeys(manifest), ['desktop/7x4', 'desktop/4x4', 'desktop/14x8']);
});

test('a dock widget needs the large and the square captures', () => {
  assert.deepEqual(requiredPreviewKeys({ ...base, targets: ['dock'] }), ['dock/large', 'dock/square']);
});

test('a widget for both targets needs every capture, and missing ones are reported', () => {
  const manifest = { ...base, targets: ['desktop', 'dock'], size: { columns: 7, rows: 4 },
    previews: { 'desktop/7x4': 'a.png', 'dock/large': 'b.png' } };
  assert.deepEqual(missingPreviews(manifest), ['dock/square']);
  assert.deepEqual(missingPreviews({ ...manifest, previews: { ...manifest.previews, 'dock/square': 'c.png' } }), []);
});

test('the gallery asks only for the captures of the target it shows', () => {
  const manifest = { ...base, targets: ['desktop', 'dock', 'topbar'], size: { columns: 7, rows: 4 },
    previews: { 'desktop/7x4': 'a.png', 'topbar': 'c.png' } };
  assert.deepEqual(missingPreviews(manifest, 'desktop'), []);
  assert.deepEqual(missingPreviews(manifest, 'topbar'), []);
  assert.deepEqual(missingPreviews(manifest, 'dock'), ['dock/large', 'dock/square']);
});

test('every widget of g-os has a picture for each of its formats', () => {
  const root = new URL('../../', import.meta.url);
  const folders = readdirSync(root).filter((name) => name.startsWith('g-os-widget-') && existsSync(new URL(`${name}/widget.json`, root)));
  for (const folder of folders) {
    const manifest = JSON.parse(readFileSync(new URL(`${folder}/widget.json`, root), 'utf8'));
    assert.deepEqual(missingPreviews(manifest), [], folder);
    for (const file of [manifest.preview, ...Object.values(manifest.previews)]) assert.ok(existsSync(new URL(`${folder}/${file}`, root)), `${folder}/${file}`);
  }
});
