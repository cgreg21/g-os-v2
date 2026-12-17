import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export function temporaryDirectory() {
  return mkdtempSync(join(tmpdir(), 'g-os-2-test-'));
}

export function manifest(overrides = {}) {
  return {
    apiVersion: 1,
    id: 'clock',
    name: 'Horloge',
    version: '1.0.0',
    requires: { 'g-os': '>=2.0.0-alpha.0 <3.0.0' },
    entry: 'widget.js',
    preview: 'preview.svg',
    css: 'widget.css',
    targets: ['desktop', 'dock'],
    ...overrides,
  };
}

/** Writes a widget package folder and returns its path. */
export function writeWidget(root, overrides = {}, files = {}) {
  const value = manifest(overrides);
  const directory = join(root, `${value.id}-${value.version}`);
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, 'widget.json'), JSON.stringify(value));
  const contents = { 'widget.js': 'export function create() {}\n', 'preview.svg': '<svg/>', 'widget.css': '.clock {}', ...files };
  for (const [name, content] of Object.entries(contents)) {
    mkdirSync(join(directory, name, '..'), { recursive: true });
    writeFileSync(join(directory, name), content);
  }
  return directory;
}
