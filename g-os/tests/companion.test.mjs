import assert from 'node:assert/strict';
import test from 'node:test';
import { freeName, pairLink, safeName } from '../src/companion/models/server-names.ts';
import { readAppDecks, readDeck, readDevices, readLine, readRequest, webAddress, withAppDeck } from '../dist/companion/models/protocol.js';

test('a message of the network is checked before it is obeyed', () => {
  assert.equal(readRequest(null), null);
  assert.equal(readRequest('move'), null);
  assert.equal(readRequest({ t: 'eval', s: '1' }), null);
  assert.deepEqual(readRequest({ t: 'volume', v: 12 }), { t: 'volume', v: 1 });
  assert.deepEqual(readRequest({ t: 'brightness', v: -1 }), { t: 'brightness', v: 0 });
  assert.deepEqual(readRequest({ t: 'move', x: NaN, y: 1e9 }), { t: 'move', x: 0, y: 4000 });
  assert.equal(readRequest({ t: 'button', b: 9, down: true }), null);
  assert.equal(readRequest({ t: 'media', a: 'destroy' }), null);
  assert.equal(readRequest({ t: 'text', s: 12 }), null);
  assert.deepEqual(readRequest({ t: 'keys', s: '<Super>l', more: 1 }), { t: 'keys', s: '<Super>l' });
});

test('only web pages are opened', () => {
  assert.equal(webAddress(' https://exemple.fr/a '), 'https://exemple.fr/a');
  for (const address of ['file:///etc/passwd', 'javascript:1', 'https://', 'ssh://a', null]) assert.equal(webAddress(address), '');
  assert.equal(readRequest({ t: 'run', kind: 'url', value: 'file:///home', title: 'x' }), null);
});

test('the deck keeps only buttons that can be used', () => {
  const app = { kind: 'app', value: 'firefox.desktop', title: 'Firefox' };
  assert.deepEqual(readDeck(JSON.stringify([app, { kind: 'command', value: 'rm' }, { kind: 'app' }, 3])), [app]);
  assert.deepEqual(readDeck('oups'), []);
  assert.equal(readRequest({ t: 'deck', buttons: Array(500).fill(app) }).buttons.length, 120);
});

test('each application may have its deck, and an empty one is removed', () => {
  const buttons = [{ kind: 'keys', value: '<Primary>t', title: 'Onglet' }];
  const firefox = { app: 'firefox.desktop', title: 'Firefox', buttons };
  assert.deepEqual(readRequest({ t: 'app-deck', ...firefox, more: 1 }), { t: 'app-deck', ...firefox });
  assert.equal(readRequest({ t: 'app-deck', buttons }), null);
  assert.equal(readRequest({ t: 'app-deck', app: 'a.desktop' }), null);
  assert.deepEqual(readAppDecks(JSON.stringify([firefox, { app: 'vide.desktop', buttons: [] }, 4])), [firefox]);
  const files = { app: 'files.desktop', title: 'Fichiers', buttons };
  const both = withAppDeck([firefox], files);
  assert.deepEqual(both.map(({ app }) => app), ['firefox.desktop', 'files.desktop']);
  assert.deepEqual(withAppDeck(both, { ...firefox, buttons: [] }), [files]);
});

test('devices are read with a name, and lines that are not events are left out', () => {
  assert.deepEqual(readDevices('[{"id":"a","hash":"b","name":"  Mon \\n tel "},{"id":"c"}]'), [{ id: 'a', hash: 'b', name: 'Mon tel' }]);
  assert.equal(readLine('une ligne de GLib'), null);
  assert.equal(readLine('{"e":"ready"}').e, 'ready');
});

test('a received file never leaves the folder nor replaces another one', () => {
  assert.equal(safeName('../../.bashrc'), '_.._.bashrc');
  assert.equal(safeName('...'), 'fichier');
  assert.equal(safeName('a/b\\c.txt'), 'a_b_c.txt');
  assert.ok(safeName(`${'é'.repeat(300)}.jpeg`).endsWith('.jpeg'));
  const taken = new Set(['a.txt', 'a (2).txt', 'b']);
  assert.equal(freeName('a.txt', (name) => taken.has(name)), 'a (3).txt');
  assert.equal(freeName('b', (name) => taken.has(name)), 'b (2)');
});

test('the QR code holds what the application needs', () => {
  const link = new URL(pairLink('192.168.1.4', 47820, 'ab', 'cd', 'Mon PC & moi'));
  assert.deepEqual(Object.fromEntries(link.searchParams), { h: '192.168.1.4', p: '47820', f: 'ab', s: 'cd', n: 'Mon PC & moi' });
});
