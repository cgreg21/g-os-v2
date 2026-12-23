import assert from 'node:assert/strict';
import test from 'node:test';
import { lateText, readReminders, withReminder } from '../src/reminders/models/reminder-list.ts';
import { readReminder, untilText, whenText } from '../src/reminders/models/reminder-text.ts';

/** A Wednesday. */
const now = new Date(2026, 11, 23, 10, 30, 20);
const show = (date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
const read = (text, at = now) => {
  const found = readReminder(text, at);
  return found && [show(found.at), found.text];
};

test('a length of time counts from now', () => {
  assert.deepEqual(read('sortir le plat dans 20 min'), ['2026-12-23 10:50', 'Sortir le plat']);
  assert.deepEqual(read('dans 1h30 appeler Paul'), ['2026-12-23 12:00', 'Appeler Paul']);
  assert.deepEqual(read('pause dans une heure'), ['2026-12-23 11:30', 'Pause']);
  assert.deepEqual(read('pause dans une heure et demie'), ['2026-12-23 12:00', 'Pause']);
  assert.deepEqual(read('thé dans un quart d’heure'), ['2026-12-23 10:45', 'Thé']);
  assert.deepEqual(read('thé dans une demi heure'), ['2026-12-23 11:00', 'Thé']);
  assert.deepEqual(read('relancer Zoé dans 3 jours'), ['2026-12-26 10:30', 'Relancer Zoé']);
  assert.deepEqual(read('relancer Zoé dans une semaine à 9h'), ['2026-12-30 9:00', 'Relancer Zoé']);
  assert.equal(readReminder('dans 2 minutes', now).at.getSeconds(), 20);
});

test('a time is the next one, today or tomorrow', () => {
  assert.deepEqual(read('appeler le garage à 15 h'), ['2026-12-23 15:00', 'Appeler le garage']);
  assert.deepEqual(read('Appeler le garage à 9h15'), ['2026-12-24 9:15', 'Appeler le garage']);
  assert.deepEqual(read('15:45 réunion'), ['2026-12-23 15:45', 'Réunion']);
  assert.deepEqual(read('manger à midi'), ['2026-12-23 12:00', 'Manger']);
  assert.deepEqual(read('film à 8 h du soir'), ['2026-12-23 20:00', 'Film']);
  assert.deepEqual(read('film à 8 h et demie du soir'), ['2026-12-23 20:30', 'Film']);
  assert.deepEqual(read('film ce soir'), ['2026-12-23 19:00', 'Film']);
  assert.deepEqual(read('à 15h'), ['2026-12-23 15:00', 'Rappel']);
});

test('a day is found with its time, or in the morning', () => {
  assert.deepEqual(read('rappelle-moi d’appeler Léa demain'), ['2026-12-24 9:00', 'Appeler Léa']);
  assert.deepEqual(read('poubelles demain soir'), ['2026-12-24 19:00', 'Poubelles']);
  assert.deepEqual(read('poubelles demain soir à 8h'), ['2026-12-24 20:00', 'Poubelles']);
  assert.deepEqual(read('dentiste apres-demain à 14h'), ['2026-12-25 14:00', 'Dentiste']);
  assert.deepEqual(read('réunion lundi à 14 h avec Zoé'), ['2026-12-28 14:00', 'Réunion avec Zoé']);
  assert.deepEqual(read('réunion mercredi à 14 h'), ['2026-12-23 14:00', 'Réunion'], 'today, still to come');
  assert.deepEqual(read('réunion mercredi à 9 h'), ['2026-12-30 9:00', 'Réunion'], 'today, but over');
  assert.deepEqual(read('réunion mercredi prochain à 14 h'), ['2026-12-30 14:00', 'Réunion']);
  assert.deepEqual(read('anniversaire de Tom le 3 janvier'), ['2027-1-3 9:00', 'Anniversaire de Tom']);
  assert.deepEqual(read('loyer le 1er février à 10h'), ['2027-2-1 10:00', 'Loyer']);
  assert.deepEqual(read('loyer le 5/1 à 10h'), ['2027-1-5 10:00', 'Loyer']);
  assert.deepEqual(read('loyer le 5'), ['2027-1-5 9:00', 'Loyer']);
  assert.deepEqual(read('vœux le 31 décembre 2026 à minuit'), ['2026-12-31 0:00', 'Vœux']);
});

test('a sentence without a moment, or with one that is over, is not a reminder', () => {
  for (const text of ['', 'acheter du pain', 'réunion de 2 h', 'thé du matin', 'acheter 3 heaumes', 'aujourd’hui à 9h', 'le 31 février', 'à 25h', 'le 3 mars 2020']) {
    assert.equal(read(text), null, text);
  }
  assert.deepEqual(read('réunion de 2 h demain'), ['2026-12-24 9:00', 'Réunion de 2 h']);
});

test('the moment is written in words', () => {
  const at = (...parts) => new Date(2026, 11, ...parts);
  assert.deepEqual([at(22, 9), at(23, 15), at(24, 9, 5), at(28, 14), at(30, 14), new Date(2027, 0, 1, 9)].map((date) => whenText(date, now)),
    ['Hier à 09:00', 'Aujourd’hui à 15:00', 'Demain à 09:05', 'Lundi à 14:00', '30 décembre à 14:00', '1er janvier 2027 à 09:00']);
  assert.deepEqual([at(23, 10, 50, 20), at(23, 12, 35), at(23, 12, 30, 20), at(24, 9), at(26, 10, 30, 20)].map((date) => untilText(date, now)),
    ['dans 20 min', 'dans 2 h 05', 'dans 2 h', 'dans 22 h 30', 'dans 3 jours']);
});

test('the reminders are kept in order, and a missed one says when it was for', () => {
  const at = (hours) => new Date(2026, 11, 23, hours).getTime();
  const two = withReminder(withReminder([], 'B', new Date(at(15))), 'A', new Date(at(9)));
  assert.deepEqual(two, [{ id: 2, text: 'A', at: at(9) }, { id: 1, text: 'B', at: at(15) }]);
  assert.deepEqual(readReminders(JSON.stringify([...two].reverse().concat(null, { id: 1 }, { id: 'x', text: 'c', at: 1 }))), two);
  assert.deepEqual(readReminders('oups'), []);
  assert.equal(lateText(two[0], now), 'C’était prévu : aujourd’hui à 09:00');
  assert.equal(lateText({ at: now.getTime() - 30_000 }, now), '');
});
