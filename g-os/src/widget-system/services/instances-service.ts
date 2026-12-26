import GLib from 'gi://GLib';
import { ResourceScope, signal, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import {
  readWidgetInstances, readWidgetState, removeWidgetState, writeWidgetState, type WidgetInstance,
} from '../models/instances.ts';
import type { FreeCell } from '../models/free-cell.ts';
import { stackOnto, unstack, updateInstance } from '../models/stacks.ts';

/**
 * Widget instances and their state, stored in the `widget-instances` and `widget-state` settings so that the
 * widget manager in the preferences (another process) sees and edits the same data. Also publishes the errors
 * the manager displays (`widget-errors`).
 */
export class WidgetInstancesService implements Service {
  private readonly current = signal<readonly WidgetInstance[]>([]);
  private readonly errors = new Map<string, string>();
  private readonly scope = new ResourceScope();
  readonly instances: ReadonlySignal<readonly WidgetInstance[]> = this.current;

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    this.current.set(readWidgetInstances(this.settings.string('widget-instances')));
    this.settings.watch(['widget-instances'], () => this.current.set(readWidgetInstances(this.settings.string('widget-instances'))), this.scope);
    this.settings.setString('widget-errors', '{}');
  }

  stop(): void {
    this.scope.dispose();
    this.errors.clear();
  }

  /** Calls `callback` when a widget of that place changes, whatever happens to the others. */
  watchTarget(target: WidgetInstance['target'], callback: () => void, scope: ResourceScope): void {
    const read = () => JSON.stringify(this.current.get().filter((instance) => instance.target === target));
    let last = read();
    scope.add(this.current.subscribe(() => {
      const next = read();
      if (next === last) return;
      last = next;
      callback();
    }));
  }

  get(id: string): WidgetInstance | undefined {
    return this.current.get().find((instance) => instance.id === id);
  }

  private write(instances: readonly WidgetInstance[]): boolean {
    if (!this.settings.settings.is_writable('widget-instances')) return false;
    this.settings.setString('widget-instances', JSON.stringify(instances));
    return true;
  }

  update(id: string, changes: Partial<Omit<WidgetInstance, 'id'>>): boolean {
    return this.write(updateInstance(this.current.get(), id, changes));
  }

  /** Puts a widget on another one, in its stack. */
  stack(id: string, onto: string): boolean {
    return this.write(stackOnto(this.current.get(), id, onto, GLib.uuid_string_random()));
  }

  /** Takes a widget out of its stack, to a free cell when the screen has one. */
  unstack(id: string, cell: FreeCell | null): boolean {
    return this.write(unstack(this.current.get(), id, cell));
  }

  /** Saves the same widgets, with other fields. */
  replace(instances: readonly WidgetInstance[]): boolean {
    return this.write(instances);
  }

  add(instance: WidgetInstance): boolean {
    return this.write([...this.current.get(), instance]);
  }

  /** Removes an instance and its state. */
  remove(id: string): boolean {
    const instances = this.current.get();
    if (!instances.some((instance) => instance.id === id) || !this.write(instances.filter((instance) => instance.id !== id))) return false;
    const state = removeWidgetState(this.settings.string('widget-state'), id);
    if (state !== undefined) this.settings.setString('widget-state', state);
    return true;
  }

  /** Removes every instance of an uninstalled widget. */
  removeWidget(widget: string): void {
    for (const instance of this.current.get().filter((value) => value.widget === widget)) this.remove(instance.id);
  }

  state(id: string): Record<string, unknown> {
    return readWidgetState(this.settings.string('widget-state'), id);
  }

  saveState(id: string, changes: Readonly<Record<string, unknown>>): void {
    if (this.settings.settings.is_writable('widget-state')) {
      this.settings.setString('widget-state', writeWidgetState(this.settings.string('widget-state'), id, changes));
    }
  }

  /** Calls `callback` with the new state of `id` whenever `widget-state` changes. */
  watchState(id: string, callback: (state: Record<string, unknown>) => void, scope: ResourceScope): void {
    this.settings.watch(['widget-state'], () => callback(this.state(id)), scope);
  }

  /** Publishes an error for a widget or an instance in the manager. */
  report(id: string, error: unknown): void {
    this.errors.set(id, error instanceof Error ? error.message : String(error));
    this.publishErrors();
  }

  clearError(id: string): void {
    if (this.errors.delete(id)) this.publishErrors();
  }

  clearErrors(): void {
    this.errors.clear();
    this.publishErrors();
  }

  private publishErrors(): void {
    this.settings.setString('widget-errors', JSON.stringify(Object.fromEntries(this.errors)));
  }
}
