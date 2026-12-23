import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import { screenId } from '../../core/services/screens-service.ts';
import { fromFraction, matchWindows, type LayoutWindow, type WindowLayout } from '../models/window-layouts.ts';
import { appOf } from './layout-windows.ts';
import { canTile, type WindowTiles } from './window-tiles.ts';

/** How long an application may take to show its window. */
const PATIENCE = 30_000;
/** An application may open several windows by itself: it is only asked for the next one after this time without any. */
const NEXT = 1500;

interface Opening {
  readonly layout: WindowLayout;
  /** The window that took each place; null while it is awaited. */
  readonly windows: (Meta.Window | null)[];
  readonly workspace: Meta.Workspace;
  readonly scope: ResourceScope;
}

/** Puts the windows of a layout back in their places, and opens those that are missing. */
export class LayoutOpener {
  private readonly tasks = createGLibTaskScheduler();
  private opening: Opening | null = null;

  constructor(private readonly tiles: WindowTiles) {}

  dispose(): void {
    this.stop();
    this.tasks.destroy();
  }

  open(layout: WindowLayout): void {
    this.stop();
    const workspace = global.workspace_manager.get_active_workspace();
    const open = global.display.get_tab_list(Meta.TabList.NORMAL_ALL, workspace).filter((window) => canTile(window))
      .map((window) => ({ window, app: appOf(window) ?? '', title: window.title ?? '' }));
    const windows = matchWindows(layout.windows, open).map((found) => found?.window ?? null);
    const opening = this.opening = { layout, windows, workspace, scope: new ResourceScope() };
    windows.forEach((window, index) => {
      if (window) this.place(window, layout.windows[index]!);
    });
    this.stack();
    windows.filter((window) => window !== null).at(-1)?.activate(global.get_current_time());
    const missing = new Set(layout.windows.filter((_, index) => !windows[index]).map(({ app }) => app));
    if (missing.size === 0) {
      this.stop();
      return;
    }
    opening.scope.connect(global.window_manager, 'map', (_manager: unknown, actor: unknown) => this.arrived((actor as Meta.WindowActor).meta_window));
    this.tasks.timeout('patience', PATIENCE, () => this.stop());
    for (const app of missing) this.request(app);
  }

  /** The places of an application still without a window. */
  private awaited(app: string): number[] {
    const { layout, windows } = this.opening!;
    return layout.windows.flatMap((place, index) => place.app === app && !windows[index] ? [index] : []);
  }

  private request(id: string): void {
    const app = Shell.AppSystem.get_default().lookup_app(id);
    if (!app) {
      Main.notify('Disposition incomplète', `L’application « ${id.replace(/\.desktop$/, '')} » n’est plus installée.`);
      return;
    }
    if (app.state === Shell.AppState.STOPPED) app.activate();
    else if (app.can_open_new_window()) app.open_new_window(-1);
    else {
      // Its only window is on another workspace.
      const { windows, workspace } = this.opening!;
      const window = app.get_windows().find((other) => canTile(other) && !windows.includes(other));
      if (!window) return;
      window.change_workspace(workspace);
      this.arrived(window);
    }
  }

  private arrived(window: Meta.Window | null): void {
    const { opening } = this;
    if (!opening || !canTile(window) || opening.windows.includes(window)) return;
    const app = appOf(window);
    if (!app) return;
    const [index, ...others] = this.awaited(app);
    if (index === undefined) return;
    opening.windows[index] = window;
    this.place(window, opening.layout.windows[index]!);
    this.stack();
    if (others.length > 0) {
      this.tasks.timeout(`next-${app}`, NEXT, () => {
        if (this.opening === opening && this.awaited(app).length > 0) this.request(app);
      });
    } else if (opening.windows.every(Boolean)) this.stop();
  }

  private place(window: Meta.Window, { screen, zone, maximized, frame }: LayoutWindow): void {
    const id = this.opening!.layout.screens[screen];
    const monitor = Main.layoutManager.monitors.find((other) => screenId(other) === id)?.index ?? Main.layoutManager.primaryIndex;
    if (window.minimized) window.unminimize();
    if (maximized) this.tiles.place(window, monitor, 'maximized');
    else if (zone) this.tiles.place(window, monitor, zone);
    else {
      this.tiles.forget(window);
      if (window.is_maximized()) window.unmaximize();
      const { x, y, width, height } = fromFraction(frame, Main.layoutManager.getWorkAreaForMonitor(monitor));
      window.move_resize_frame(false, x, y, width, height);
    }
  }

  /** In the order they had, above the other windows. */
  private stack(): void {
    for (const window of this.opening!.windows) window?.raise();
  }

  private stop(): void {
    this.opening?.scope.dispose();
    this.opening = null;
    this.tasks.cancel('patience');
  }
}
