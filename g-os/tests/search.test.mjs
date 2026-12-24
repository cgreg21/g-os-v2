import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expressionOf, matching, wordsOf } from '../dist/search/models/search-text.js';
import { SearchList } from '../dist/search/models/search-list.js';

const find = (query, ...texts) => matching(texts, wordsOf(query), (text) => text);

test('accents and capitals do not count, and every word is needed in any order', () => {
  assert.deepEqual(find('telech', 'Téléchargements', 'Images'), ['Téléchargements']);
  assert.deepEqual(find('2026 rapport', 'Rapport 2026.odt', 'Rapport 2025.odt'), ['Rapport 2026.odt']);
  assert.deepEqual(find('', 'a'), []);
  assert.deepEqual(find('c++ (', 'Notes C++ (1)'), ['Notes C++ (1)']);
});

test('what begins with the search comes first, then what has a word that does, in their order', () => {
  assert.deepEqual(find('note', 'Prénotes', 'Mes notes', 'Notes b', 'Notes a'), ['Notes b', 'Notes a', 'Mes notes', 'Prénotes']);
});

test('a calculation is told from words, dates of files and numbers', () => {
  for (const [query, expression] of [['12,5*4', '12,5*4'], ['5 x 3 =', '5×3'], ['15% de 80', '15% * 80'], ['sqrt(2)', 'sqrt(2)'],
    ['20 cm en pouces', '20 cm en pouces'], ['10 EUR vers USD', '10 EUR en USD'], ['-2 + 5', '-2 + 5']]) assert.equal(expressionOf(query), expression, query);
  for (const query of ['', 'firefox', '42', '-5', 'rapport-2026', '3 fichiers', 'photo (2)', '9'.repeat(300) + '+1']) assert.equal(expressionOf(query), null, query);
});

const source = (title, limit, names) => ({ title, limit, find: (words) => (words.length ? matching(names, words, (name) => name) : names)
  .map((name) => ({ key: name, title: name, detail: '', icon: null, run() {} })) });

test('the results keep the order and the limit of their sources; an empty source has no title', () => {
  const list = new SearchList([source('Applications', 2, ['Agenda', 'Archives', 'Aide']), source('Fichiers', 4, ['agenda.odt'])]);
  assert.deepEqual(list.sections.get().map(({ title, results }) => [title, results.length]), [['Applications', 2], ['Fichiers', 1]]);
  list.type('odt');
  assert.deepEqual(list.sections.get().map(({ title }) => title), ['Fichiers']);
});

test('the kinds whose best result is found by its name come first, between the fixed ones', () => {
  const by = (title, place, ...found) => ({ title, limit: 3, place, find: () => found.map((name) => ({ key: name, title: name, detail: '', icon: null, run() {} })) });
  const list = new SearchList([by('Applications', undefined, 'Lecteur'), by('Réglages', undefined, 'Son'), by('GNOME', 'last', 'Son'), by('Calcul', 'first', '4')]);
  list.type('son');
  assert.deepEqual(list.sections.get().map(({ title }) => title), ['Calcul', 'Réglages', 'Applications', 'GNOME']);
});

test('the keys go through every kind of results and come back; typing goes back to the first', () => {
  const list = new SearchList([source('A', 2, ['a1', 'a2']), source('B', 2, ['a3'])]);
  list.move(-1);
  assert.equal(list.current.get().title, 'a3');
  list.move(1);
  assert.equal(list.current.get().title, 'a1');
  list.move(1);
  list.type('a');
  assert.equal(list.current.get().title, 'a1');
  list.type('zzz');
  list.move(1);
  assert.equal(list.current.get(), null);
});
