import type Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, connectGObjectSignal, signal, type ReadonlySignal } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';

interface HiddenGroup {
  readonly windows: Map<Meta.Window, number[]>;
  readonly focusedWindow: Meta.Window | null;
}

/**
 * "Afficher le bureau": minimizes the windows of the active workspace, and restores them on the second call.
 * Windows the user restores or closes meanwhile leave the group.
 */
export class DesktopToggleService implements Service {
  private readonly groups = new Map<Meta.Workspace, HiddenGroup>();
  private readonly shown = signal(false);
  private readonly scope = new ResourceScope();
  /** True when the windows of the active workspace are minimized by this service. */
  readonly desktopShown: ReadonlySignal<boolean> = this.shown;

  start(): void {
    connectGObjectSignal(global.workspace_manager, 'active-workspace-changed', () => this.update(), this.scope);
  }

  stop(): void {
    for (const workspace of [...this.groups.keys()]) this.restore(workspace, false);
    this.scope.dispose();
  }

  actionName(): string {
    return this.shown.get() ? 'Restaurer les fenêtres' : 'Afficher le bureau';
  }

  toggle(): void {
    const workspace = global.workspace_manager.get_active_workspace();
    Main.overview.hide();
    if (this.groups.has(workspace)) {
      this.restore(workspace, true);
      return;
    }
    const windows = workspace.list_windows().filter((window) => !window.minimized && !window.skip_taskbar && window.can_minimize());
    if (windows.length === 0) return;
    const group: HiddenGroup = { windows: new Map(), focusedWindow: global.display.focus_window };
    this.groups.set(workspace, group);
    for (const window of windows) {
      group.windows.set(window, [
        window.connect('unmanaged', () => this.forget(workspace, window)),
        window.connect('notify::minimized', () => {
          if (!window.minimized) this.forget(workspace, window);
        }),
      ]);
      window.minimize();
    }
    this.update();
  }

  private forget(workspace: Meta.Workspace, window: Meta.Window): void {
    const group = this.groups.get(workspace);
    const ids = group?.windows.get(window);
    if (!group || !ids) return;
    for (const id of ids) window.disconnect(id);
    group.windows.delete(window);
    if (group.windows.size === 0) this.groups.delete(workspace);
    this.update();
  }

  private restore(workspace: Meta.Workspace, restoreFocus: boolean): void {
    const group = this.groups.get(workspace);
    if (!group) return;
    this.groups.delete(workspace);
    let focusedWindowRestored = false;
    for (const [window, ids] of group.windows) {
      for (const id of ids) window.disconnect(id);
      if (window.minimized && window.located_on_workspace(workspace)) {
        window.unminimize();
        focusedWindowRestored ||= window === group.focusedWindow;
      }
    }
    if (restoreFocus && focusedWindowRestored && group.focusedWindow &&
      global.workspace_manager.get_active_workspace() === workspace) Main.activateWindow(group.focusedWindow);
    this.update();
  }

  private update(): void {
    this.shown.set(this.groups.has(global.workspace_manager.get_active_workspace()));
  }
}
