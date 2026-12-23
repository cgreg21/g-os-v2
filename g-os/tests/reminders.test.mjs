import assert from 'node:assert/strict';
import test from 'node:test';
import { atLastTime, lateText, momentText, readReminders, snoozes, withoutReminder, withReminder } from '../src/reminders/models/reminder-list.ts';
import { copiedSentence, readReminder, untilText, whenText } from '../src/reminders/models/reminder-text.ts';

/** A Wednesday. */
const now = new Date(2026, 11, 23, 10, 30, 20);
const show = (date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
const read = (text, at = now) => {
  const found = readReminder(text, at);
  return found && [show(found.at), found.text];
};

test('a copied text becomes a sentence on one line, not too long', () => {
  assert.equal(copiedSentence('  Réunion\r\n\n\tjeudi à 14 h\n'), 'Réunion jeudi à 14 h');
  assert.deepEqual(read(copiedSentence('Réunion\n jeudi à 14 h')), ['2026-12-24 14:00', 'Réunion']);
  assert.equal(copiedSentence('a'.repeat(5000)).length, 200);
});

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
  for (const text of ['', 'acheter du pain', 'réunion de 2 h', 'thé du matin', 'acheter 3 heaumes', 'aujourd’hui à 9h', 'le 31 février', 'à 25h', 'le 3 mars 2020', 'le 5/13']) {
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
  const two = withReminder(withReminder([], { text: 'B', at: new Date(at(15)) }), { text: 'A', at: new Date(at(9)) });
  assert.deepEqual(two, [{ id: 2, text: 'A', at: at(9) }, { id: 1, text: 'B', at: at(15) }]);
  assert.deepEqual(readReminders(JSON.stringify([...two].reverse().concat(null, { id: 1 }, { id: 'x', text: 'c', at: 1 }))), two);
  assert.deepEqual(readReminders('oups'), []);
  assert.equal(lateText(two[0], now), 'C’était prévu : aujourd’hui à 09:00');
  assert.equal(lateText({ at: now.getTime() - 30_000 }, now), '');
});

const readRepeat = (text, at = now) => {
  const found = readReminder(text, at);
  return found && [momentText(found, at), show(found.at), found.text];
};

test('a reminder that comes back says how, and starts at its next time', () => {
  const cases = {
    'sortir les poubelles tous les mardis à 20 h': ['Tous les mardis à 20:00', '2026-12-29 20:00', 'Sortir les poubelles'],
    'pause tous les jours à 16h': ['Tous les jours à 16:00', '2026-12-23 16:00', 'Pause'],
    'pause chaque jour à 9 h': ['Tous les jours à 09:00', '2026-12-24 9:00', 'Pause'],
    'tous les soirs fermer les volets': ['Tous les jours à 19:00', '2026-12-23 19:00', 'Fermer les volets'],
    'cachet chaque soir à 8h': ['Tous les jours à 20:00', '2026-12-23 20:00', 'Cachet'],
    'réveil en semaine à 7h': ['Du lundi au vendredi à 07:00', '2026-12-24 7:00', 'Réveil'],
    'réveil tous les matins de la semaine à 7h': ['Du lundi au vendredi à 07:00', '2026-12-24 7:00', 'Réveil'],
    'tous les jours du lundi au vendredi à 18h bilan': ['Du lundi au vendredi à 18:00', '2026-12-23 18:00', 'Bilan'],
    'courir tous les week-ends à 10h': ['Tous les week-ends à 10:00', '2026-12-26 10:00', 'Courir'],
    'piscine tous les lundis, mercredis et vendredis à 18h30': ['Tous les lundis, mercredis et vendredis à 18:30', '2026-12-23 18:30', 'Piscine'],
    'piscine tous les mardis et tous les jeudis soir': ['Tous les mardis et jeudis à 19:00', '2026-12-24 19:00', 'Piscine'],
    'réunion chaque mercredi à 9h': ['Tous les mercredis à 09:00', '2026-12-30 9:00', 'Réunion'],
    'ménage un samedi sur deux': ['Un samedi sur deux à 09:00', '2026-12-26 9:00', 'Ménage'],
    'ménage une semaine sur deux le vendredi à 17h': ['Un vendredi sur deux à 17:00', '2026-12-25 17:00', 'Ménage'],
    'bilan tous les quinze jours': ['Un mercredi sur deux à 09:00', '2026-12-30 9:00', 'Bilan'],
    'arroser tous les 3 jours à 18 h': ['Tous les 3 jours à 18:00', '2026-12-23 18:00', 'Arroser'],
    'arroser un jour sur deux': ['Un jour sur deux à 09:00', '2026-12-24 9:00', 'Arroser'],
    'plantes toutes les semaines': ['Tous les mercredis à 09:00', '2026-12-30 9:00', 'Plantes'],
    'loyer le 5 de chaque mois': ['Le 5 de chaque mois à 09:00', '2027-1-5 9:00', 'Loyer'],
    'loyer tous les 5 du mois à 10h': ['Le 5 de chaque mois à 10:00', '2027-1-5 10:00', 'Loyer'],
    'loyer tous les mois le 1er': ['Le 1er de chaque mois à 09:00', '2027-1-1 9:00', 'Loyer'],
    'TVA tous les trois mois le 31': ['Tous les 3 mois, le 31 à 09:00', '2026-12-31 9:00', 'TVA'],
    'anniversaire de Tom tous les ans le 3 janvier': ['Tous les ans, le 3 janvier à 09:00', '2027-1-3 9:00', 'Anniversaire de Tom'],
    'anniversaire de Léa tous les 29 février': ['Tous les ans, le 29 février à 09:00', '2027-2-28 9:00', 'Anniversaire de Léa'],
    'boire toutes les 2 heures': ['Toutes les 2 h', '2026-12-23 12:30', 'Boire'],
    'boire toutes les heures à partir de 14h': ['Toutes les heures', '2026-12-23 14:00', 'Boire'],
    'boire toutes les 1h30': ['Toutes les 1 h 30', '2026-12-23 12:00', 'Boire'],
    'bouger toutes les demi-heures': ['Toutes les 30 min', '2026-12-23 11:00', 'Bouger'],
    'stage tous les jours à 8h à partir de lundi': ['Tous les jours à 08:00', '2026-12-28 8:00', 'Stage'],
    'stage tous les jeudis à partir du 5': ['Tous les jeudis à 09:00', '2027-1-7 9:00', 'Stage'],
  };
  for (const [text, expected] of Object.entries(cases)) assert.deepEqual(readRepeat(text), expected, text);
  for (const text of ['tous les 45 du mois', 'pour tous les enfants', 'chaque fois', 'tous les 0 jours', 'toutes les heures à 25h']) assert.equal(readRepeat(text), null, text);
  assert.equal(readReminder('gâteau pour tous les enfants demain', now).repeat, undefined);
});

test('the next times follow the calendar', () => {
  const times = (text, count, at = now) => {
    let [reminder] = withReminder([], readReminder(text, at));
    return Array.from({ length: count }, () => {
      const shown = show(new Date(reminder.at));
      [reminder] = withoutReminder([reminder], reminder.id, new Date(reminder.at));
      return shown;
    });
  };
  assert.deepEqual(times('tva le 31 de chaque mois', 4), ['2026-12-31 9:00', '2027-1-31 9:00', '2027-2-28 9:00', '2027-3-31 9:00']);
  assert.deepEqual(times('en semaine à 7h', 4), ['2026-12-24 7:00', '2026-12-25 7:00', '2026-12-28 7:00', '2026-12-29 7:00']);
  assert.deepEqual(times('un samedi sur deux', 3), ['2026-12-26 9:00', '2027-1-9 9:00', '2027-1-23 9:00']);
  assert.deepEqual(times('toutes les 2 semaines le dimanche', 2), ['2026-12-27 9:00', '2027-1-10 9:00']);
  assert.deepEqual(times('tous les 29 février', 3), ['2027-2-28 9:00', '2028-2-29 9:00', '2029-2-28 9:00']);
  assert.deepEqual(times('tous les jours à 9h', 3, new Date(2027, 2, 26, 12)), ['2027-3-27 9:00', '2027-3-28 9:00', '2027-3-29 9:00'], 'the clocks change');
});

test('a reminder that comes back is answered one time at a time', () => {
  const at = (day, hours = 9) => new Date(2026, 11, day, hours).getTime();
  const daily = { id: 1, text: 'A', at: at(20), repeat: { unit: 'day', every: 1 } };
  const hourly = { id: 2, text: 'B', at: at(20), repeat: { unit: 'minute', every: 60 } };
  const once = { id: 3, text: 'C', at: at(20) };
  const last = atLastTime([daily, hourly, once], now);
  assert.deepEqual(last.map((reminder) => reminder.at), [at(23), at(20), at(20)], 'only the last of the missed times');
  assert.equal(atLastTime(last, now), last, 'nothing more to change');
  assert.deepEqual(withoutReminder(last, 1, now)[0].at, at(24));
  assert.deepEqual(withoutReminder(last, 2, now)[1].at, at(23, 11));
  assert.deepEqual(withoutReminder(last, 3, now), [last[0], last[1]]);
  const labels = (reminder, date) => snoozes(reminder, date).map(({ label }) => label);
  assert.deepEqual(labels(once, now), ['Dans 10 min', 'Dans 1 h', 'Demain']);
  assert.deepEqual(labels(last[0], now), ['Dans 10 min', 'Dans 1 h'], 'tomorrow it comes back by itself');
  assert.deepEqual(labels(last[1], now), ['Dans 10 min']);
  const broken = [{ unit: 'week', every: 1 }, { unit: 'day', every: 0 }, { unit: 'month', every: 1, date: 40 }, 'x'].map((repeat) => ({ ...daily, repeat }));
  assert.deepEqual(readReminders(JSON.stringify([...broken, daily])), [daily]);
});
