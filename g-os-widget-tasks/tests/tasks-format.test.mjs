import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addTask, clampStart, clearDone, MAX_TASKS, pageText, readTasks, removeTask, taskRows, taskSummary, toggleTask, visibleCount,
} from '../dist/app/tasks-format.js';

const task = (text, done = false) => ({ text, done });

test('a task is added trimmed, and never to an empty or a full list', () => {
  assert.deepEqual(addTask([], '  Pain  '), [task('Pain')]);
  assert.equal(addTask([], '   '), null);
  const full = Array.from({ length: MAX_TASKS }, (_v, i) => task(`t${i}`));
  assert.equal(addTask(full, 'x'), null);
  assert.equal(readTasks(full.concat(task('extra'))).length, MAX_TASKS);
});

test('the rows of a page skip the done tasks unless they are shown', () => {
  const items = [task('a', true), task('b'), task('c')];
  assert.deepEqual(taskRows(items, false, 0).map((row) => row.text), ['b', 'c']);
  assert.deepEqual(taskRows(items, true, 0).map((row) => row.text), ['a', 'b', 'c']);
  assert.equal(taskRows(items, true, 0)[0].textClass, 'g-os-task-text g-os-task-done');
});

test('the page stays within the visible rows', () => {
  assert.equal(clampStart(8, 5), 4);
  assert.equal(clampStart(8, 0), 0);
  assert.equal(clampStart(4, 9), 4);
});

test('toggle, remove and clear keep the other tasks in place', () => {
  const items = [task('a'), task('b', true), task('c')];
  assert.deepEqual(toggleTask(items, 0)[0], task('a', true));
  assert.deepEqual(removeTask(items, 1), [task('a'), task('c')]);
  assert.deepEqual(clearDone(items), [task('a'), task('c')]);
});

test('the summary tells what is left', () => {
  assert.equal(taskSummary([task('a'), task('b', true), task('c')]), '2 à faire');
  assert.equal(taskSummary([task('a', true)]), 'Tout est fait');
  assert.equal(taskSummary([]), 'Aucune tâche');
});

test('the pages are told only when there are several', () => {
  assert.equal(pageText(4, 0), '');
  assert.equal(pageText(5, 0), '1/2');
  assert.equal(pageText(5, 40), '2/2');
  assert.equal(visibleCount([task('a'), task('b', true)], false), 1);
  assert.equal(visibleCount([task('a'), task('b', true)], true), 2);
});
