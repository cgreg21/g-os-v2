import assert from 'node:assert/strict';
import test from 'node:test';
import { ClipboardHistory, IMAGES_LIMIT, pngSize, previewText, readableType, thumbnailSize } from '../dist/clipboard/models/clipboard-history.js';

const image = (name, size = 10) => ({ image: { bytes: { name, get_size: () => size, equal: (other) => other.name === name }, width: 4, height: 3 } });
const filled = (...texts) => {
  const history = new ClipboardHistory();
  for (const text of texts) history.add({ text }, 10);
  return history;
};
const texts = (history) => history.shown().map((entry) => entry.image?.bytes.name ?? entry.text);

test('secrets and files are not kept, and a text comes before its picture', () => {
  assert.equal(readableType(['text/plain;charset=utf-8', 'x-kde-passwordManagerHint']), null);
  assert.equal(readableType(['text/plain', 'x-special/gnome-copied-files']), null);
  assert.equal(readableType(['image/png', 'text/html', 'text/plain']), 'text/plain');
  assert.equal(readableType(['text/html', 'image/png']), 'image/png');
  assert.equal(readableType(['application/x-other']), null);
});

test('a copy made again goes back to the top, and blank ones are ignored', () => {
  const history = filled('a', 'b', '  \n', 'a');
  assert.deepEqual(texts(history), ['a', 'b']);
  history.add(image('x'), 10);
  history.add({ text: 'c' }, 10);
  history.add(image('x'), 10);
  assert.deepEqual(texts(history), ['x', 'c', 'a', 'b']);
});

test('a line that says when can become a reminder, but not a colour', () => {
  const history = filled('#112233', 'réunion\n  jeudi à 14 h', 'bonjour', `${'mot '.repeat(400)} demain`);
  history.add(image('x'), 10);
  assert.deepEqual(history.shown().map((entry) => history.hasMoment(entry)), [false, false, false, true, false]);
  assert.deepEqual(history.shown().map((entry) => history.isSentence(entry)), [false, true, true, true, true]);
  history.colors.set(['#112233']);
  history.show('colors');
  assert.equal(history.isSentence(history.current()), false);
});

test('the oldest copies leave beyond the limit, except the pinned ones, which come first', () => {
  const history = filled('a', 'b', 'c');
  history.move(-1);
  history.togglePin(1);
  assert.equal(history.current().text, 'a');
  history.add({ text: 'd' }, 2);
  assert.deepEqual(texts(history), ['a', 'd', 'c']);
  history.trim(1);
  assert.deepEqual(texts(history), ['a', 'd']);
  assert.ok(history.clearable());
  history.clear();
  assert.deepEqual(texts(history), ['a']);
  assert.ok(!history.clearable());
});

test('the images share a limit of memory', () => {
  const history = filled('a');
  for (const name of ['x', 'y', 'z']) history.add(image(name, IMAGES_LIMIT / 2), 10);
  assert.deepEqual(texts(history), ['z', 'y', 'a']);
});

test('the search filters the list, and the selection goes round it', () => {
  const history = filled('Bonjour', 'bonsoir', 'salut');
  assert.equal(history.current().text, 'salut');
  history.move(-1);
  assert.equal(history.current().text, 'Bonjour');
  history.search('BON');
  assert.deepEqual(texts(history), ['bonsoir', 'Bonjour']);
  assert.equal(history.current().text, 'bonsoir');
  history.move(1);
  history.remove(history.current().id);
  assert.equal(history.current().text, 'bonsoir');
  history.search('zzz');
  history.move(1);
  assert.equal(history.current(), null);
});

test('a preview shows the first full lines without their common indentation, and the size of a PNG is read', () => {
  assert.equal(previewText('\n    if (a)\n      b();\n\n    c();\n    d();'), 'if (a)\n  b();\nc();');
  const png = new Uint8Array(24);
  png.set([0x89, 0x50, 0x4e, 0x47]);
  new DataView(png.buffer).setUint32(16, 640);
  new DataView(png.buffer).setUint32(20, 480);
  assert.deepEqual(pngSize(png), { width: 640, height: 480 });
  assert.equal(pngSize(new Uint8Array(30)), null);
  assert.deepEqual(thumbnailSize(1920, 1080), { width: 128, height: 72 });
  assert.deepEqual(thumbnailSize(20, 10), { width: 20, height: 10 });
});
