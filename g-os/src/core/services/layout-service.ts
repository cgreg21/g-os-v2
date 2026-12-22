import { ResourceScope, effect, signal, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { DragAndDropController } from 'gnome-extension-framework/ui';
import type { ScreensService } from './screens-service.ts';

/**
 * "Modifier la disposition" mode shared by the panel, the Dock and the desktop, with one drag-and-drop controller
 * per screen, whose layout-editing flag follows the mode.
 */
export class LayoutService implements Service {
  private readonly editingSignal = signal(false);
  private readonly controllers = new Map<string, DragAndDropController>();
  private readonly scope = new ResourceScope();
  readonly editing: ReadonlySignal<boolean> = this.editingSignal;

  constructor(private readonly screens: ScreensService) {}

  start(): void {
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
    this.editingSignal.set(false);
  }

  setEditing(editing: boolean): void {
    this.editingSignal.set(editing);
  }

  /** Drag-and-drop controller of a screen, for drag sources and drop targets placed on it. */
  dnd(screenId: string): DragAndDropController | undefined {
    return this.controllers.get(screenId);
  }
}
