import assert from 'node:assert/strict';
import test from 'node:test';
import { colorOf, hexColor, withColor } from '../src/common/models/colors.ts';
import { readSnippets, withSnippet } from '../src/common/models/snippets.ts';
import { cleanText, enlargement, installedLanguages } from '../src/screen-tools/models/screen-text.ts';

test('a colour is written, recognized, and kept once', () => {
  assert.equal(hexColor(255, 8, 0), '#FF0800');
  assert.deepEqual([' #fff ', '#1e90ff', '#1e90ff80', '#12', 'red', '#1e90ff !'].map(colorOf), ['#fff', '#1e90ff', '#1e90ff80', null, null, null]);
  assert.deepEqual(withColor(['#A', '#B'], '#B'), ['#B', '#A']);
  assert.equal(withColor(Array.from({ length: 24 }, (_, index) => `#${index}`), '#new').length, 24);
});

test('the texts ready to paste are read, and added once', () => {
  assert.deepEqual(readSnippets('oups'), []);
  assert.deepEqual(readSnippets('[{"title":"A","text":"a"},{"title":"vide","text":" "},{"text":"b"},null]'), [{ title: 'A', text: 'a' }]);
  const one = withSnippet([], { title: '', text: 'a' });
  assert.equal(withSnippet(one, { title: 'X', text: 'a' }), one);
  assert.equal(withSnippet(one, { title: '', text: 'b' }).length, 2);
});

test('the languages, the size and the text of Tesseract', () => {
  assert.deepEqual(installedLanguages('List of available languages in "/usr/share/tessdata/" (3):\neng\nfra\nosd\n'), ['eng', 'fra']);
  assert.equal(enlargement(400, 100), 3);
  assert.equal(enlargement(8000, 4000), 1);
  assert.equal(cleanText('Bonjour  \n\n\n\nà tous\n\f'), 'Bonjour\n\nà tous');
});
