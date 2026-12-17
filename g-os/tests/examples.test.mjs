import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WidgetStore } from '../dist/widget-system/models/store.js';
import { nodeFileSystem } from '../scripts/node-file-system.mjs';

const examples = new URL('../examples/', import.meta.url).pathname;

test('every example widget installs in the store', () => {
  const store = new WidgetStore(nodeFileSystem, mkdtempSync(join(tmpdir(), 'g-os-examples-')));
  for (const name of readdirSync(examples))
    assert.equal(store.install(join(examples, name)).manifest.id, name);
});
