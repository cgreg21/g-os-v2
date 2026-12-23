import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanName, freeName, mergeState, profileText, readProfile, sameSettings, SESSION_KEYS, stateOf } from '../dist/core/models/profile.js';

test('a profile is read back as it was written', () => {
  const profile = { name: 'Été & <travail>', settings: { 'icon-size': '52', 'dock-item-order': "['a', 'b']" } };
  assert.deepEqual(readProfile(profileText(profile)), profile);
});

test('a file that is not a g-os backup is refused', () => {
  for (const text of ['', '[]', '{}', '{"app":"other","version":1,"settings":{}}', '{"app":"g-os","version":1}'])
    assert.throws(() => readProfile(text), /pas une sauvegarde/);
  assert.throws(() => readProfile('{"app":"g-os","version":2,"settings":{}}'), /autre version/);
});

test('session keys and values that are not texts are dropped', () => {
  const text = JSON.stringify({ app: 'g-os', version: 1, settings: { 'widget-monitors': "'x'", 'icon-size': 3, 'show-dock': 'true' } });
  assert.deepEqual(readProfile(text), { name: 'Profil importé', settings: { 'show-dock': 'true' } });
});

test('the session keys exist in the schema', () => {
  const schema = readFileSync(new URL('../schemas/org.gnome.shell.extensions.g-os-2.gschema.xml', import.meta.url), 'utf8');
  for (const key of SESSION_KEYS) assert.ok(schema.includes(`<key name="${key}"`), key);
});

test('names are tidied and never taken twice', () => {
  assert.equal(cleanName('  Mon \n profil '), 'Mon profil');
  assert.equal(freeName('A', []), 'A');
  assert.equal(freeName('A', ['A', 'A (2)']), 'A (3)');
});

test('the content of the widgets does not tell two configurations apart', () => {
  assert.ok(sameSettings({ a: '1', 'widget-state': 'x' }, { a: '1' }));
  assert.ok(!sameSettings({ a: '1' }, { a: '1', b: '2' }));
});

test('the state follows its widgets, and a profile never replaces what was written since', () => {
  assert.equal(stateOf('{"a":{"t":1},"gone":{"t":2}}', '[{"id":"a"}]'), '{"a":{"t":1}}');
  assert.equal(stateOf('broken', 'broken'), '{}');
  assert.deepEqual(JSON.parse(mergeState('{"a":{"t":"old"},"b":{"t":"back"}}', '{"a":{"t":"new"}}')), { a: { t: 'new' }, b: { t: 'back' } });
});
