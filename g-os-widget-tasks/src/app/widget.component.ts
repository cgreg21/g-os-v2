import {
  Component, input, signal, type GosWidgetContext,
} from 'gnome-extension-framework/runtime';
import {
  addTask, clearDone, PAGE_SIZE, readTasks, removeTask, taskRows, taskSummary, taskTopText, toggleTask,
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
export default class TasksWidgetComponent {
  readonly context = input.required<GosWidgetContext<TasksConfig, TasksState>>();
  /** The index of the first visible row of the list. */
  readonly start = signal(0);
  /** The task typed in the entry, not yet added. */
  readonly draft = signal('');

  title(): string {
    return 'Taches';
  }

  items(): Task[] {
    return readTasks(this.context().state.get().items);
  }

  summary(): string {
    return taskSummary(this.items());
  }

  topText(): string {
    return taskTopText(this.items());
  }

  rows(): TaskRow[] {
    return taskRows(this.items(), this.context().config['show-done'], this.start.get());
  }

  isTopbar(): boolean {
    return this.context().target === 'topbar';
  }

  isDesktop(): boolean {
    return this.context().target === 'desktop';
  }

  isDock(): boolean {
    return this.context().target === 'dock';
  }

  isSquareDock(): boolean {
    return this.isDock() && this.context().square;
  }

  iconSize(): number {
    return this.context().iconSize ?? 24;
  }

  rootClass(): string {
    if (this.isTopbar()) return '';
    const frame = this.isDesktop() ? 'g-os-desktop-widget g-os-utility-widget' : 'g-os-utility-widget g-os-utility-dock';
    return `${frame} card tasks-widget`;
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

  previousPage(): void {
    this.start.set(Math.max(0, this.start.get() - PAGE_SIZE));
  }

  nextPage(): void {
    this.start.set(this.start.get() + PAGE_SIZE);
  }

  private save(items: Task[]): void {
    this.context().state.set({...this.context().state.get(), items});
  }
}
