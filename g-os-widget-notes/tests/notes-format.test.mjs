import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  edited, eraseOrRestore, noteFirstLine, noteHeight, NOTE_MAX_LENGTH, scrollTo, topbarLine,
} from '../dist/app/notes-format.js';

test('the top bar and the Dock show the first written line of the note', () => {
  assert.equal(noteFirstLine('Courses\nPain'), 'Courses');
  assert.equal(noteFirstLine('\n  \n  Pain '), 'Pain');
  assert.equal(noteFirstLine(''), 'Note vide');
  assert.equal(noteFirstLine(undefined), 'Note vide');
});

test('a long line is cut in the top bar', () => {
  assert.equal(topbarLine('Courses'), 'Courses');
  const line = topbarLine('Liste de courses pour le week-end');
  assert.equal(line, 'Liste de courses pour le we…');
  assert.ok(line.length <= 28);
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
