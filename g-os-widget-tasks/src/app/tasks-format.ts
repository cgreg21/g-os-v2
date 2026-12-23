/** Formats and list rules of the tasks widget, kept apart from GJS so they can be tested with Node. */

import type { CompactFormat, CompactView } from '../../../g-os/types/compact-view.js';

export interface Task {
  readonly text: string;
  readonly done: boolean;
}

/** Limits of the list. */
export const MAX_TASKS = 32;
export const MAX_TASK_LENGTH = 160;
export const PAGE_SIZE = 4;

/** A row of the list: the task, its index in the whole list, and the classes and icons to show. */
export interface TaskRow {
  readonly index: number;
  readonly text: string;
  readonly textClass: string;
  readonly toggleIcon: string;
  readonly toggleName: string;
}

/** The tasks kept in the state, at most MAX_TASKS. */
export function readTasks(items: readonly Task[] | undefined): Task[] {
  return (items ?? []).slice(0, MAX_TASKS);
}

export function doneCount(items: readonly Task[]): number {
  return items.filter((item) => item.done).length;
}

/** What is left to do, for the top bar and the card. */
export function taskSummary(items: readonly Task[]): string {
  const left = items.length - doneCount(items);
  if (left > 0) return `${left} à faire`;
  return items.length > 0 ? 'Tout est fait' : 'Aucune tâche';
}

/** « 1/3 » for the page of `start`; empty when they all fit on one. */
export function pageText(visibleCount: number, start: number): string {
  const pages = Math.ceil(visibleCount / PAGE_SIZE);
  return pages > 1 ? `${clampStart(start, visibleCount) / PAGE_SIZE + 1}/${pages}` : '';
}

/** The first page is the start; the page is kept on a whole number of pages, within the visible rows. */
export function clampStart(start: number, visibleCount: number): number {
  return Math.min(start, Math.max(0, Math.floor((visibleCount - 1) / PAGE_SIZE) * PAGE_SIZE));
}

/** How many tasks the pages hold. */
export function visibleCount(items: readonly Task[], showDone: boolean): number {
  return showDone ? items.length : items.length - doneCount(items);
}

/** The rows of the current page. Done tasks are left out unless showDone is set. */
export function taskRows(items: readonly Task[], showDone: boolean, start: number): TaskRow[] {
  const visible = items.map((item, index) => ({item, index})).filter(({item}) => showDone || !item.done);
  const first = clampStart(start, visible.length);
  return visible.slice(first, first + PAGE_SIZE).map(({item, index}) => ({
    index,
    text: item.text,
    textClass: item.done ? 'g-os-task-text g-os-task-done' : 'g-os-task-text',
    toggleIcon: item.done ? 'checkbox-checked-symbolic' : 'checkbox-symbolic',
    toggleName: item.done ? 'Marquer à faire' : 'Terminer la tâche',
  }));
}

/** The list with a new task, or null when the text is empty or the list is full. */
export function addTask(items: readonly Task[], text: string): Task[] | null {
  const trimmed = text.trim().slice(0, MAX_TASK_LENGTH);
  if (!trimmed || items.length >= MAX_TASKS) return null;
  return [...items, {text: trimmed, done: false}];
}

/** The list with the task at `index` done or not done again. */
export function toggleTask(items: readonly Task[], index: number): Task[] {
  return items.map((item, rank) => rank === index ? {...item, done: !item.done} : item);
}

/** The list without the task at `index`. */
export function removeTask(items: readonly Task[], index: number): Task[] {
  return items.filter((_item, rank) => rank !== index);
}

/** The list without the tasks done. */
export function clearDone(items: readonly Task[]): Task[] {
  return items.filter((item) => !item.done);
}

/** What g-os shows in the bar and in the Dock: the share that is done, what is left and the next task. */
export function tasksCompact(items: readonly Task[], format: CompactFormat): CompactView {
  const left = items.length - doneCount(items);
  const icon = left > 0 || items.length === 0 ? 'view-list-bullet-symbolic' : 'object-select-symbolic';
  const summary = taskSummary(items);
  if (format === 'line') return { pictures: [{ icon }], title: summary };
  const ring = items.length > 0 ? doneCount(items) / items.length * 100 : 0;
  return {
    pictures: [{ ring, ...(left > 0 ? { text: String(left) } : { icon }) }],
    title: summary,
    detail: items.find((item) => !item.done)?.text ?? '',
  };
}
