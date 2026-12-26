import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const source = new URL('../src/', import.meta.url).pathname;
/** They say what a changed key does, not what its value is. */
const TABLES = ['common/models/settings-effects.ts', 'panel/services/live-settings.ts'];

/** Kept for the settings files of former versions; the preferences do not show it. */
const FORMER = ['dock-widget-sizes'];

function* files(folder) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) {
      if (path !== join(source, 'prefs')) yield* files(path);
    } else if (/\.ts$/.test(entry.name) && !TABLES.some((table) => path.endsWith(table))) yield path;
  }
}

test('every setting offered to the user is read by the extension', () => {
  const names = new Set();
  const patterns = [];
  for (const path of files(source)) {
    const code = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const [, name] of code.matchAll(/['"`]([a-z][a-z0-9-]*)['"`]/g)) names.add(name);
    for (const [, start, end] of code.matchAll(/`((?:[a-z][a-z0-9-]*-)?)\$\{[^}`]*\}([a-z0-9-]*)`/g)) if (start || end) patterns.push(new RegExp(`^${start}[a-z0-9-]+${end}$`));
  }
  const { settings } = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
  const unread = Object.keys(settings.keys).filter((key) => !FORMER.includes(key) && !names.has(key) && !patterns.some((pattern) => pattern.test(key)));
  assert.deepEqual(unread, []);
});
