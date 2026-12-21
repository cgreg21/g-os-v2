import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryOf, presentCategories } from '../dist/widget-system/models/categories.js';

test('a known category is kept and anything else goes to "Autres"', () => {
  assert.equal(categoryOf('Météo'), 'Météo');
  assert.equal(categoryOf(undefined), 'Autres');
  assert.equal(categoryOf('Jeux'), 'Autres');
});

test('only the categories with widgets are listed, in gallery order, "Autres" last', () => {
  assert.deepEqual(presentCategories(['Système', 'Horloges', 'Autres', 'Horloges']), ['Horloges', 'Système', 'Autres']);
  assert.deepEqual(presentCategories([]), []);
});
