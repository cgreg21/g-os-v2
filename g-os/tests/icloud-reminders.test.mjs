import assert from 'node:assert/strict';
import test from 'node:test';
import { confirm, knownFar, merge, readLinks } from '../src/reminders/models/icloud-merge.ts';
import { repeatOf, ruleOf } from '../src/reminders/models/icloud-repeat.ts';
import { needsUser, stateText, waitAfter } from '../src/reminders/models/icloud-state.ts';
import { readReminders } from '../src/reminders/models/reminder-list.ts';

/** A Wednesday. */
const now = new Date(2026, 11, 30, 10, 0);
const at = (day, hour = 9) => new Date(2026, 11, day, hour).getTime();
const DAILY = { frequency: 0, interval: 1, days: [], dates: [], other: false };
const FIRST_MONDAY = { frequency: 2, interval: 1, days: [1], dates: [], other: true };
const far = (id, text, when, rule = null) => ({ id, text, at: when, rule });
const links = (...pairs) => ({ list: 'L', links: pairs.map(([name, when]) => ({ far: name, at: when })) });
const snapshot = (reminders, gone = []) => ({ list: 'L', reminders, gone });

test('a new reminder goes to iCloud, and is linked once it is there', () => {
  const local = [{ id: 1, text: 'Garage', at: at(31) }];
  const merged = merge(local, links(), snapshot([]), now);
  assert.deepEqual(merged.changes, [{ do: 'create', id: 1, text: 'Garage', at: at(31), rule: null }]);
  const settled = confirm(merged.reminders, merged.links, merged.changes, [{ id: 'A' }]);
  assert.deepEqual(settled.reminders, [{ id: 1, text: 'Garage', at: at(31), far: 'A' }]);
  assert.deepEqual(settled.links, links(['A', at(31)]));
  assert.deepEqual(merge(settled.reminders, settled.links, snapshot([far('A', 'Garage', at(31))]), now),
    { reminders: settled.reminders, links: settled.links, changes: [] }, 'nothing more to do');
});

test('what fails is asked again, and never made twice', () => {
  const local = [{ id: 1, text: 'Garage', at: at(31) + 420 }];
  const first = merge(local, links(), snapshot([]), now);
  const failed = confirm(first.reminders, first.links, first.changes, [{ error: 'network' }]);
  assert.equal(merge(failed.reminders, failed.links, snapshot([]), now).changes.length, 1);
  // It was created, but the answer was lost: iCloud keeps whole seconds.
  const found = merge(failed.reminders, failed.links, snapshot([far('A', 'Garage', at(31))]), now);
  assert.deepEqual(found.changes, []);
  assert.deepEqual(found.reminders.map(({ id, far: name }) => [id, name]), [[1, 'A']]);
});

test('a reminder of iCloud comes here, follows it, and leaves once it is done', () => {
  const first = merge([{ id: 4, text: 'Thé', at: at(30, 9) }], links(), snapshot([far('A', ' Pain ', at(31)), far('B', 'Sans date', null)]), now);
  assert.deepEqual(first.reminders, [{ id: 4, text: 'Thé', at: at(30, 9) }, { id: 5, text: 'Pain', at: at(31), far: 'A' }]);
  assert.deepEqual(first.changes, [], 'one that already waits for an answer here stays here');
  const later = merge(first.reminders, first.links, snapshot([far('A', 'Pain et lait', at(31, 18))]), now);
  assert.deepEqual(later.reminders[1], { id: 5, text: 'Pain et lait', at: at(31, 18), far: 'A' });
  const undated = merge(later.reminders, later.links, snapshot([far('A', 'Pain et lait', null)]), now);
  assert.deepEqual([undated.reminders.length, undated.links.links.length, undated.changes.length], [1, 0, 0]);
  const done = merge(later.reminders, later.links, snapshot([], ['A']), now);
  assert.deepEqual([done.reminders.length, done.links.links.length, done.changes.length], [1, 0, 0]);
});

test('missing without being over, a reminder stays', () => {
  const mine = [{ id: 1, text: 'Pain', at: at(31), far: 'A' }];
  const merged = merge(mine, links(['A', at(31)]), snapshot([]), now);
  assert.deepEqual([merged.reminders, merged.links, merged.changes], [mine, links(['A', at(31)]), []]);
  assert.deepEqual(knownFar(mine, links(['A', 1], ['B', 2])), ['A', 'B']);
});

test('answered here, it is completed there, unless it was put off there', () => {
  const answered = merge([], links(['A', at(30)]), snapshot([far('A', 'Pain', at(30))]), now);
  assert.deepEqual(answered.changes, [{ do: 'complete', id: 'A' }]);
  assert.deepEqual(confirm([], answered.links, answered.changes, [{}]).links.links, []);
  assert.deepEqual(confirm([], answered.links, answered.changes, [{ error: 'failed' }]).links, links(['A', at(30)]), 'tried again');
  const putOff = merge([], links(['A', at(30)]), snapshot([far('A', 'Pain', at(31))]), now);
  assert.deepEqual([putOff.changes, putOff.reminders.length], [[], 1]);
});

test('a number given again does not mix two reminders up', () => {
  const merged = merge([{ id: 1, text: 'Dentiste', at: at(31) }], links(['A', at(30)]), snapshot([far('A', 'Pain', at(30))]), now);
  assert.deepEqual(merged.changes.map((change) => change.do), ['complete', 'create']);
});

test('what comes back moves on both sides', () => {
  const daily = (when) => ({ id: 1, text: 'Pilule', at: when, repeat: { unit: 'day', every: 1 }, far: 'A' });
  const answered = merge([daily(at(31))], links(['A', at(30)]), snapshot([far('A', 'Pilule', at(30), DAILY)]), now);
  assert.deepEqual(answered.changes, [{ do: 'move', id: 'A', at: at(31) }]);
  assert.deepEqual(confirm(answered.reminders, answered.links, answered.changes, [{}]).links, links(['A', at(31)]));
  const there = merge([daily(at(30))], links(['A', at(30)]), snapshot([far('A', 'Pilule', at(31), DAILY)]), now);
  assert.deepEqual([there.changes, there.reminders[0].at], [[], at(31)]);
  const both = merge([daily(at(31))], links(['A', at(30)]), snapshot([far('A', 'Pilule', at(31), DAILY)]), now);
  assert.deepEqual([both.changes, both.reminders[0].at], [[], at(31)]);
  // The computer was off for three days: g-os only shows the last time, and that is not an answer.
  const missed = merge([daily(at(30))], links(['A', at(27)]), snapshot([far('A', 'Pilule', at(27), DAILY)]), now);
  assert.deepEqual([missed.changes, missed.reminders[0].at], [[], at(30)]);
});

test('a rule that g-os does not know is shown for its next time, and never ended', () => {
  const first = merge([], links(), snapshot([far('A', 'Réunion', at(31), FIRST_MONDAY)]), now);
  assert.deepEqual(first.reminders, [{ id: 1, text: 'Réunion', at: at(31), far: 'A' }]);
  const answered = merge([], first.links, snapshot([far('A', 'Réunion', at(31), FIRST_MONDAY)]), now);
  assert.deepEqual([answered.changes, answered.reminders, answered.links], [[], [], first.links]);
  const next = new Date(2027, 1, 1, 9).getTime();
  assert.equal(merge([], answered.links, snapshot([far('A', 'Réunion', next, FIRST_MONDAY)]), now).reminders[0].at, next);
});

test('another list or another account takes nothing away from here', () => {
  const mine = [{ id: 1, text: 'Pain', at: at(31), far: 'A' }];
  const merged = merge(mine, links(['A', at(31)], ['Z', at(31)]), { list: 'M', reminders: [], gone: ['A', 'Z'] }, now);
  assert.deepEqual(merged.reminders, [{ id: 1, text: 'Pain', at: at(31) }]);
  assert.deepEqual(merged.changes.map((change) => change.do), ['create']);
  assert.deepEqual(merged.links, { list: 'M', links: [] });
});

test('removed here while iCloud was creating it, it is completed next time', () => {
  const merged = merge([{ id: 1, text: 'Pain', at: at(31) }], links(), snapshot([]), now);
  const settled = confirm([], merged.links, merged.changes, [{ id: 'A' }]);
  assert.deepEqual(merge([], settled.links, snapshot([far('A', 'Pain', at(31))]), now).changes, [{ do: 'complete', id: 'A' }]);
});

test('how it comes back is the same on both sides', () => {
  const day = new Date(2026, 11, 31, 9);
  for (const repeat of [
    { unit: 'day', every: 2 }, { unit: 'week', every: 1, days: [1, 2, 3, 4, 5] }, { unit: 'month', every: 1, date: 31 },
    { unit: 'month', every: 3, date: 5 }, { unit: 'year', every: 1, date: 31 }, { unit: 'minute', every: 120 },
  ]) assert.deepEqual(repeatOf(ruleOf(repeat), day), repeat);
  assert.equal(ruleOf({ unit: 'minute', every: 20 }), null);
  assert.deepEqual(repeatOf({ ...DAILY, frequency: 1 }, day), { unit: 'week', every: 1, days: [4] }, 'the day of its date');
  assert.deepEqual(repeatOf({ ...DAILY, frequency: 2 }, day), { unit: 'month', every: 1, date: 31 });
  for (const rule of [{ ...DAILY, days: [1] }, { ...DAILY, other: true }, { ...DAILY, frequency: 2, dates: [1, 15] }, { ...DAILY, frequency: 2, dates: [-2] },
    { ...DAILY, frequency: 9 }]) assert.equal(repeatOf(rule, day), null);
  const often = [{ id: 1, text: 'Eau', at: at(30, 11), repeat: { unit: 'minute', every: 20 } }];
  assert.deepEqual(merge(often, links(), snapshot([]), now).changes, [], 'every 20 minutes stays here');
});

test('the settings are read whatever they hold', () => {
  assert.deepEqual(readLinks('{'), { list: '', links: [] });
  assert.deepEqual(readLinks('{"list":"L","links":[{"far":"A","at":1},{"far":2}]}'), links(['A', 1]));
  assert.equal(readReminders('[{"id":1,"text":"a","at":1,"far":"A"},{"id":2,"text":"b","at":1,"far":3}]').length, 1);
  assert.deepEqual([0, 1, 2, 9].map(waitAfter), [5, 10, 20, 60]);
  assert.ok(needsUser('login') && !needsUser('network') && stateText('') !== stateText('connected'));
});
