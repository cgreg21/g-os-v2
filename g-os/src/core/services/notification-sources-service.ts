import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, connectGObjectSignal, signal, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';

/**
 * Follows the notification sources of the message tray. `revision` changes whenever a source appears, leaves
 * or changes its counts: the panel notifications button and the Dock badges refresh on it.
 */
export class NotificationSourcesService implements Service {
  private readonly scope = new ResourceScope();
  private readonly sources = new Map<object, ResourceScope>();
  private readonly revisionSignal = signal(0);
  readonly revision: ReadonlySignal<number> = this.revisionSignal;

  start(): void {
    const tray = Main.messageTray as any;
    connectGObjectSignal(tray, 'source-added', (_tray: unknown, source: any) => this.watch(source), this.scope);
    connectGObjectSignal(tray, 'source-removed', (_tray: unknown, source: any) => {
      this.sources.get(source)?.dispose();
      this.sources.delete(source);
      this.bump();
    }, this.scope);
    for (const source of tray.getSources()) this.watch(source);
    this.scope.add(() => {
      for (const scope of this.sources.values()) scope.dispose();
      this.sources.clear();
    });
  }

  stop(): void {
    this.scope.dispose();
  }

  /** Sources currently in the tray, with their notifications. */
  list(): any[] {
    return (Main.messageTray as any).getSources();
  }

  private watch(source: any): void {
    if (!this.sources.has(source)) {
      const scope = new ResourceScope();
      for (const name of ['notify::count', 'notify::unseen-count']) connectGObjectSignal(source, name, () => this.bump(), scope);
      this.sources.set(source, scope);
    }
    this.bump();
  }

  private bump(): void {
    this.revisionSignal.set(this.revisionSignal.get() + 1);
  }
}
