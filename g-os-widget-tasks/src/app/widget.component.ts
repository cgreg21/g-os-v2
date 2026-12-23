import {Component, effect, GosUtilityWidget, input, signal, type GosWidgetContext} from 'gnome-extension-framework/runtime';
import type { CompactApi } from '../../../g-os/types/compact-view.js';
import {
  addTask, clampStart, clearDone, doneCount, PAGE_SIZE, pageText, readTasks, removeTask, taskRows, tasksCompact, taskSummary, toggleTask, visibleCount,
  type Task, type TaskRow,
} from './tasks-format.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface TasksConfig {
  readonly 'show-done': boolean;
  readonly [key: string]: string | number | boolean;
}

/** The persistent state: the tasks. */
export interface TasksState {
  readonly items?: readonly Task[];
  readonly [key: string]: unknown;
}

@Component({selector: 'g-os-tasks-widget', templateUrl: './widget.component.gtpl'})
export default class TasksWidgetComponent extends GosUtilityWidget {
  protected readonly cardClass = 'tasks-widget';
  readonly context = input.required<GosWidgetContext<TasksConfig, TasksState>>();
  /** The index of the first visible row of the list. */
  readonly start = signal(0);
  /** The task typed in the entry, not yet added. */
  readonly draft = signal('');

  readonly refs = {
    entry: (entry: {clutter_text: {connect(name: string, callback: () => void): unknown}}) => {
      entry.clutter_text.connect('activate', () => this.add());
    },
  };

  onInit(): void {
    const {compact, compactFormat} = this.context().api as unknown as CompactApi;
    if (compactFormat) effect(() => compact(tasksCompact(this.items(), compactFormat)));
  }

  items(): Task[] {
    return readTasks(this.context().state.get().items);
  }

  summary(): string {
    return taskSummary(this.items());
  }

  pages(): string {
    return pageText(this.visible(), this.start.get());
  }

  hasDone(): boolean {
    return doneCount(this.items()) > 0;
  }

  rows(): TaskRow[] {
    return taskRows(this.items(), this.context().config['show-done'], this.start.get());
  }

  add(): void {
    const next = addTask(this.items(), this.draft.get());
    if (!next) return;
    this.save(next);
    this.draft.set('');
  }

  toggle(index: number): void {
    this.save(toggleTask(this.items(), index));
  }

  remove(index: number): void {
    this.save(removeTask(this.items(), index));
  }

  clearDone(): void {
    this.save(clearDone(this.items()));
  }

  /** From the page that is shown: tasks may have been removed since. */
  turnPage(by: number): void {
    const visible = this.visible();
    this.start.set(clampStart(Math.max(0, clampStart(this.start.get(), visible) + by * PAGE_SIZE), visible));
  }

  private visible(): number {
    return visibleCount(this.items(), this.context().config['show-done']);
  }

  private save(items: Task[]): void {
    this.context().state.set({...this.context().state.get(), items});
  }
}
