import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CATEGORIES, GalleryState } from '../dist/widget-system/models/gallery-state.js';
import { newDockSize } from '../dist/widget-system/models/contract.js';

const entry = (id, name, category, targets = ['desktop'], extra = {}) => ({ directory: `/w/${id}`, origin: 'bundled', manifest: { id, name, category, targets, ...extra } });
const entries = [
  entry('weather', 'Météo', 'Météo', ['desktop', 'dock'], { previews: { 'desktop/7x4': 'd.png', 'dock/large': 'k.png' } }),
  entry('clock', 'Horloge', 'Horloges', ['desktop', 'topbar'], { size: { columns: 4, rows: 4 }, previews: { 'desktop/4x4': 'c.png' } }),
  entry('timer', 'Minuteur', 'Horloges', ['desktop'], { description: 'Compte à rebours' }),
  entry('notes', 'Notes', 'Productivité'),
];
const open = (target = 'desktop') => new GalleryState(() => entries, target);
const names = (state) => state.rows().map((row) => row.entries.map((value) => value.manifest.name));

test('the gallery lists the widgets of the target by name, in lines of three', () => {
  const state = open();
  assert.deepEqual(names(state), [['Horloge', 'Météo', 'Minuteur'], ['Notes']]);
  assert.deepEqual(state.categories(), [ALL_CATEGORIES, 'Horloges', 'Productivité', 'Météo']);
  assert.deepEqual(names(open('dock')), [['Météo']]);
});

test('the category and the search filter the widgets, on their name and description', () => {
  const state = open();
  state.category.set('Horloges');
  assert.deepEqual(names(state), [['Horloge', 'Minuteur']]);
  state.query.set(' REBOURS ');
  assert.deepEqual(names(state), [['Minuteur']]);
  assert.match(state.hint(), /recherche/);
});

test('another target shows every category again, with its own title and captures', () => {
  const state = open();
  state.category.set('Productivité');
  state.pickTarget('dock');
  assert.equal(state.category.get(), ALL_CATEGORIES);
  assert.equal(state.title(), 'Ajouter un widget au Dock');
  assert.equal(state.preview(entries[0]), '/w/weather/k.png');
  assert.equal(open().preview(entries[1]), '/w/clock/c.png');
  assert.equal(open().preview(entries[2]), '');
});

test('typing that finds the same widgets keeps the same lines', () => {
  const state = open();
  const rows = state.rows();
  state.query.set(' ');
  assert.equal(state.rows(), rows);
});

test('the picture of the Dock is the one of the format a new widget takes', () => {
  const previews = { 'dock/large': 'large.png', 'dock/square': 'square.png' };
  const shown = (extra) => open('dock').preview(entry('x', 'X', 'Y', ['dock'], { previews, ...extra }));
  assert.equal(shown({}), '/w/x/large.png');
  assert.equal(shown({ dockFormat: 'square' }), '/w/x/square.png');
  assert.deepEqual([newDockSize(undefined), newDockSize({}), newDockSize({ dockFormat: 'square' })], [0, 0, 1]);
});
