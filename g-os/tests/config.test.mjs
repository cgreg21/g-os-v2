import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateConfiguration } from '../scripts/generate-config.mjs';

test('metadata.json and the schema come from config.json', () => {
  const root = mkdtempSync(join(tmpdir(), 'g-os-config-'));
  cpSync(new URL('../config.json', import.meta.url), join(root, 'config.json'));
  const config = generateConfiguration(root);
  const metadata = JSON.parse(readFileSync(join(root, 'metadata.json'), 'utf8'));
  assert.equal(metadata['settings-schema'], config.settings.id);
  const xml = readFileSync(join(root, 'schemas', `${config.settings.id}.gschema.xml`), 'utf8');
  assert.equal((xml.match(/<key /g) ?? []).length, Object.keys(config.settings.keys).length);
  assert.match(xml, /<key name="dock-position" type="i">\n      <range min="0" max="2"\/>/);
});
