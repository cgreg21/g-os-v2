import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAUNCHER_LIMIT, LAUNCHERS_LENGTH, raiseLauncher, readLaunchers, siteAddress, targetName, writeLaunchers } from '../dist/common/models/launchers.js';
import { widgetConfiguration } from '../dist/widget-system/models/instances.js';

const site = (target, more = {}) => ({ kind: 'site', target, name: '', icon: '', ...more });

test('a stored list is read again as it was written, without what is not a launcher', () => {
  const list = [site('https://gnome.org', { name: 'GNOME' }), { kind: 'command', target: 'ls -l', name: '', icon: 'folder' }];
  assert.deepEqual(readLaunchers(writeLaunchers(list)), list);
  assert.deepEqual(readLaunchers(JSON.stringify([{ kind: 'robot', target: 'x' }, { kind: 'app' }, null, 3, { kind: 'app', target: ' a.desktop ' }])),
    [{ kind: 'app', target: 'a.desktop', name: '', icon: '' }]);
  for (const stored of ['', 'not json', '{}', undefined]) assert.deepEqual(readLaunchers(stored), []);
  assert.equal(readLaunchers(JSON.stringify(Array(40).fill(site('https://a.fr')))).length, LAUNCHER_LIMIT);
});

test('the address of a site can be typed without its protocol', () => {
  assert.equal(siteAddress(' gnome.org '), 'https://gnome.org');
  assert.equal(siteAddress('http://localhost:8080/a'), 'http://localhost:8080/a');
  for (const typed of ['', 'deux mots', 'file:///etc/passwd', 'javascript://x']) assert.equal(siteAddress(typed), '', typed);
});

test('a launcher without a name takes the one of its target', () => {
  assert.equal(targetName(site('https://www.gnome.org/apps?x=1')), 'gnome.org');
  assert.equal(targetName({ kind: 'command', target: '/usr/bin/htop -d 5' }), 'htop');
  assert.equal(targetName({ kind: 'folder', target: 'file:///home/a/Mes%20images/' }), 'Mes images');
  assert.equal(targetName({ kind: 'folder', target: 'file:///' }), '/');
  assert.equal(targetName({ kind: 'folder', target: 'file:///a/100%' }), '100%');
});

test('a launcher goes one place up, and the first one stays', () => {
  const list = ['a', 'b', 'c'].map((name) => site(name));
  assert.deepEqual(raiseLauncher(list, 2).map(({ target }) => target), ['a', 'c', 'b']);
  assert.deepEqual(raiseLauncher(list, 0), list);
  assert.deepEqual(raiseLauncher(list, 3), list);
});

test('the option of a list keeps a text longer than the others', () => {
  const field = { key: 'launchers', title: 'Raccourcis', type: 'text', default: '' };
  const long = 'x'.repeat(5000);
  assert.equal(widgetConfiguration([{ ...field, editor: 'launchers' }], { launchers: long }).launchers, long);
  assert.ok(widgetConfiguration([field], { launchers: long }).launchers.length < 5000);
  assert.ok(widgetConfiguration([{ ...field, editor: 'launchers' }], { launchers: 'x'.repeat(LAUNCHERS_LENGTH * 2) }).launchers.length <= LAUNCHERS_LENGTH);
});
