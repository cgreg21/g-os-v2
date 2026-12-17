import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { ResourceScope, effect, signal, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { LayoutEditor } from '../../common/services/layout-editor.ts';
import { DragAndDropController } from 'gnome-extension-framework/ui';
import { createGLibTaskScheduler } from './glib-task-scheduler.ts';
import type { SettingsService } from './settings-service.ts';
import type { ScreensService } from './screens-service.ts';

/**
 * "Modifier la disposition" mode shared by the panel, the Dock and the desktop: one LayoutEditor (undo of the
 * last layout change) and one drag-and-drop controller per screen, whose layout-editing flag follows the mode.
 */
export class LayoutService implements Service {
  private editor: LayoutEditor | undefined;
  private readonly editingSignal = signal(false);
  private readonly revisionSignal = signal(0);
  private readonly restoredListeners = new Set<() => void>();
  private readonly controllers = new Map<string, DragAndDropController>();
  private readonly scope = new ResourceScope();
  readonly editing: ReadonlySignal<boolean> = this.editingSignal;
  /** Incremented on every editor change (mode or undo history). */
  readonly revision: ReadonlySignal<number> = this.revisionSignal;

  constructor(private readonly settings: SettingsService, private readonly screens: ScreensService) {}

  start(): void {
    const settings = this.settings.settings;
    const editor = new LayoutEditor(settings, createGLibTaskScheduler(),
      () => new Gio.Settings({ settings_schema: settings.settings_schema }),
      (value) => new GLib.Variant('s', value),
      () => { for (const listener of [...this.restoredListeners]) listener(); });
    this.editor = editor;
    this.scope.add(() => editor.destroy());
    this.scope.add(editor.subscribe(() => {
      this.editingSignal.set(editor.editing);
      this.revisionSignal.set(this.revisionSignal.get() + 1);
    }));
    this.scope.add(effect(() => {
      const ids = new Set(this.screens.screens.get().map((screen) => screen.id));
      for (const [id, controller] of this.controllers) {
        if (!ids.has(id)) {
          controller.destroy();
          this.controllers.delete(id);
        }
      }
      for (const id of ids) if (!this.controllers.has(id)) this.controllers.set(id, new DragAndDropController());
      const editing = this.editingSignal.get();
      for (const controller of this.controllers.values()) controller.setLayoutEditing(editing);
    }));
    this.scope.add(() => {
      for (const controller of this.controllers.values()) controller.destroy();
      this.controllers.clear();
    });
  }

  stop(): void {
    this.scope.dispose();
    this.editor = undefined;
    this.restoredListeners.clear();
  }

  setEditing(editing: boolean): void {
    this.editor?.setEditing(editing);
  }

  get canUndo(): boolean {
    return this.editor?.canUndo ?? false;
  }

  undo(): void {
    this.editor?.undo();
  }

  /** Drag-and-drop controller of a screen, for drag sources and drop targets placed on it. */
  dnd(screenId: string): DragAndDropController | undefined {
    return this.controllers.get(screenId);
  }

  /** Called after an undo restored the previous layout. */
  onRestored(listener: () => void, scope: ResourceScope): void {
    this.restoredListeners.add(listener);
    scope.add(() => this.restoredListeners.delete(listener));
  }
}
