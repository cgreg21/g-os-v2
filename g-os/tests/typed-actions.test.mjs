import assert from 'node:assert/strict';
import test from 'node:test';
import { lengthText, readBookmarks, reminderSentence, timerMinutes } from '../dist/search/models/typed-actions.js';

test('a timer is read with its length, in minutes when no unit is given', () => {
  const lengths = { 'minuteur 10': 10, 'Minuteur 10 min': 10, 'minuteur de 5 minutes': 5, 'minuteur 1 h': 60, 'minuteur 1h30': 90, 'minuteur 1 h 05 min': 65, 'minuteur 2,5 min': 2.5, 'minuteur 90 s': 1.5 };
  for (const [query, minutes] of Object.entries(lengths)) assert.equal(timerMinutes(query), minutes, query);
});

test('anything else is not a timer', () => {
  for (const query of ['', 'minuteur', 'minuteur 0', 'minuteur 25 h', 'minuteur demain', '10 min', 'minuteurs 10']) assert.equal(timerMinutes(query), null, query);
});

test('a length is written with its units', () => {
  assert.deepEqual([0.75, 10, 1.5, 60, 65, 90].map(lengthText), ['45 s', '10 min', '1 min 30 s', '1 h', '1 h 05', '1 h 30']);
});

test('a reminder is what follows the word', () => {
  assert.equal(reminderSentence('rappel appeler Paul demain à 15 h'), 'appeler Paul demain à 15 h');
  assert.equal(reminderSentence('rappelle-moi de sortir le pain dans 10 min'), 'sortir le pain dans 10 min');
  assert.equal(reminderSentence("Rappelle moi d'arroser à 18 h"), 'arroser à 18 h');
  for (const query of ['rappel', 'rappels', 'appeler Paul']) assert.equal(reminderSentence(query), null, query);
});

test('the bookmarks of Files keep their address and their name', () => {
  assert.deepEqual(readBookmarks('file:///srv/a%20b\nsftp://hote/dossier Mon serveur\n\nillisible\n'), [
    { target: 'file:///srv/a%20b', name: '' }, { target: 'sftp://hote/dossier', name: 'Mon serveur' }]);
});
