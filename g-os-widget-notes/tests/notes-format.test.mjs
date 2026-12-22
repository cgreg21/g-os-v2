import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampNote, noteFirstLine, NOTE_MAX_LENGTH } from '../dist/app/notes-format.js';

test('the top bar and the Dock show the first line of the note', () => {
  assert.equal(noteFirstLine('Courses\nPain'), 'Courses');
  assert.equal(noteFirstLine(''), 'Note vide');
  assert.equal(noteFirstLine(undefined), 'Note vide');
});

test('a note is kept at most 4000 characters', () => {
  assert.equal(clampNote('a'.repeat(NOTE_MAX_LENGTH + 10)).length, NOTE_MAX_LENGTH);
  assert.equal(clampNote('court'), 'court');
});
