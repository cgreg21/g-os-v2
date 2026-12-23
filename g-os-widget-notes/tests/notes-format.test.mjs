import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  edited, eraseOrRestore, noteHeight, NOTE_MAX_LENGTH, notesCompact, scrollTo,
} from '../dist/app/notes-format.js';

test('the bar and the Dock show the first written lines of the note', () => {
  const texts = (text, format) => { const { title, detail } = notesCompact(text, 'Notes', format); return [title, detail]; };
  assert.deepEqual(texts('Courses\n\n Pain ', 'large'), ['Courses', 'Pain']);
  assert.deepEqual(texts('\n  \n  Pain ', 'large'), ['Pain', 'Notes']);
  assert.deepEqual(texts('', 'large'), ['Note vide', 'Notes']);
  assert.deepEqual(texts('Courses\nPain', 'line'), ['Courses', '']);
});

test('a note is kept at most 4000 characters', () => {
  assert.equal(edited({}, 'a'.repeat(NOTE_MAX_LENGTH + 10)).text.length, NOTE_MAX_LENGTH);
  assert.equal(edited({}, 'court').text, 'court');
});

test('an erased note can be brought back until something else is written', () => {
  const erased = eraseOrRestore({ text: 'Pain' });
  assert.deepEqual(erased, { text: '', erased: 'Pain' });
  // The field tells that it is now empty.
  assert.deepEqual(edited(erased, ''), erased);
  assert.deepEqual(eraseOrRestore(erased), { text: 'Pain', erased: '' });
  assert.deepEqual(edited(erased, 'L'), { text: 'L', erased: '' });
  assert.deepEqual(eraseOrRestore({}), { text: '', erased: '' });
});

test('the line of the cursor stays in sight', () => {
  assert.equal(scrollTo(0, 100, 20, 40), 0);
  assert.equal(scrollTo(0, 100, 180, 200), 100);
  assert.equal(scrollTo(150, 100, 60, 80), 60);
  assert.equal(scrollTo(10, 100, -6, 20), 0);
});

test('the text fits in the card', () => {
  assert.equal(noteHeight(8), 190);
  assert.equal(noteHeight(5), 94);
});
