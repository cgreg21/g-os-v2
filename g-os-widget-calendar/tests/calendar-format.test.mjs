import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarCompact } from '../dist/app/calendar-format.js';

const DATE = { '%-d': '24', '%A': 'jeudi', '%B': 'décembre', '%b': 'déc.', '%a': 'jeu.', '%Y': '2026' };
const format = (pattern) => pattern.replace(/%-?[a-zA-Z]/g, (part) => DATE[part]);

test('the bar has the short date, with its weekday when wanted', () => {
  assert.equal(calendarCompact(format, true, 'line').title, 'jeu. 24 déc.');
  assert.equal(calendarCompact(format, false, 'line').title, '24 déc.');
});

test('the Dock has a page of the calendar, and the day in full beside it', () => {
  const view = calendarCompact(format, true, 'large');
  assert.deepEqual(view.pictures, [{ caption: 'DÉC', text: '24' }]);
  assert.deepEqual([view.title, view.detail, view.name], ['Jeudi', '24 décembre', 'Jeudi 24 décembre 2026']);
});
