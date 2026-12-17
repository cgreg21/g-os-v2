import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { DEPENDENCIES } from '../dist/prefs/models/sensitivity.js';

const root = resolve(import.meta.dirname, '..');
const schema = readFileSync(join(root, 'schemas/org.gnome.shell.extensions.g-os-2.gschema.xml'), 'utf8');
const keys = new Set([...schema.matchAll(/<key name="([^"]+)"/g)].map((match) => match[1]));
const sources = (directory) => readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
  entry.isDirectory() ? sources(join(directory, entry.name)) : /\.(ts|gtpl)$/.test(entry.name) ? [join(directory, entry.name)] : []);
const prefsSources = [join(root, 'src/prefs.ts'), ...sources(join(root, 'src/prefs'))];

test('every key named by the preferences and their templates exists in the schema', () => {
  const named = new Set();
  for (const source of prefsSources) {
    const text = readFileSync(source, 'utf8');
    for (const match of text.matchAll(/key="([a-z-]+)"/g)) named.add(match[1]);
    for (const match of text.matchAll(/'((?:dock|panel|desktop|widget|window|coverflow|menu|notification|shortcut|show|enable|icon|reserve|global|background)-[a-z-]+|icon-size|show-dock)'/g)) named.add(match[1]);
  }
  for (const [key, required] of DEPENDENCIES) for (const name of [key, ...required]) named.add(name);
  const missing = [...named].filter((key) => !keys.has(key) && !key.endsWith('-') && !key.endsWith('-symbolic'));
  assert.deepEqual(missing, []);
});

test('every preferences template is compiled into its component (AOT)', () => {
  for (const template of prefsSources.filter((path) => path.endsWith('.gtpl'))) {
    const name = template.split('/').pop();
    const owner = readdirSync(dirname(template)).filter((file) => file.endsWith('.ts'))
      .find((file) => readFileSync(join(dirname(template), file), 'utf8').includes(`templateUrl: './${name}'`));
    assert.ok(owner, `aucun @Component pour ${name}`);
    const compiled = join(root, 'dist', relative(join(root, 'src'), join(dirname(template), owner))).replace(/\.ts$/, '.js');
    assert.ok(readFileSync(compiled, 'utf8').includes('ɵrender'), compiled);
  }
});

test('the preferences process never imports the Shell', () => {
  const forbidden = /from ['"](gi:\/\/(St|Clutter|Shell|Meta|Mtk|Cogl)|resource:\/\/\/org\/gnome\/shell\/ui)/;
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = readFileSync(file, 'utf8');
    assert.doesNotMatch(text, forbidden, file);
    for (const match of text.matchAll(/(?:from|import\()\s*['"](\.[^'"]+)['"]/g)) visit(resolve(dirname(file), match[1]));
  };
  visit(join(root, 'dist/prefs.js'));
  assert.ok(seen.size > 20);
});
