import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import { appOf } from '../../core/services/window-app.ts';
import { fromFraction, matchWindows, type LayoutWindow, type WindowLayout } from '../models/window-layouts.ts';
import { connectedScreens } from './connected-screens.ts';
import { canTile, type WindowTiles } from './window-tiles.ts';

/** How long an application may take to show its window. */
const PATIENCE = 30_000;
/** An application may open several windows by itself: it is only asked for the next one after this time without any. */
const NEXT = 1500;

/** The place of a window, and the one that took it; null while it is awaited. */
interface Place {
  readonly wanted: LayoutWindow;
  /** The screen it was on. */
  readonly screen: string | undefined;
  readonly workspace: Meta.Workspace;
  window: Meta.Window | null;
}

/** Puts the windows of layouts back in their places, and opens those that are missing. */
export class LayoutOpener {
  private readonly tasks = createGLibTaskScheduler();
  private places: Place[] = [];
  private scope = new ResourceScope();

  constructor(private readonly tiles: WindowTiles) {}

  dispose(): void {
    this.stop();
    this.tasks.destroy();
  }

  /** Opens layouts together, each one on its workspace, and shows the first. */
  open(layouts: readonly WindowLayout[]): void {
    this.stop();
    const current = global.workspace_manager.get_active_workspace();
    const places = this.places = layouts.flatMap((layout) => {
      const workspace = layout.workspace > 0 ? this.workspace(layout.workspace) : current;
      const open = global.display.get_tab_list(Meta.TabList.NORMAL_ALL, workspace).filter((window) => canTile(window))
        .map((window) => ({ window, app: appOf(window) ?? '', title: window.title ?? '' }));
      const found = matchWindows(layout.windows, open);
      return layout.windows.map((wanted, index): Place =>
        ({ wanted, screen: layout.screens[wanted.screen], workspace, window: found[index]?.window ?? null }));
    });
    const first = places[0]?.workspace;
    if (!first) return;
    if (first !== current) first.activate(global.get_current_time());
    for (const place of places) this.settle(place);
    this.stack();
    places.filter(({ window, workspace }) => window && workspace === first).at(-1)?.window!.activate(global.get_current_time());
    const missing = new Set(places.filter(({ window }) => !window).map(({ wanted }) => wanted.app));
    if (missing.size === 0) {
      this.stop();
      return;
    }
    this.scope.connect(global.window_manager, 'map', (_manager: unknown, actor: unknown) => this.arrived((actor as Meta.WindowActor).meta_window));
    this.tasks.timeout('patience', PATIENCE, () => this.stop());
    for (const app of missing) this.request(app);
  }

  /** A workspace by its number. GNOME removes the empty ones, unless it is asked to wait for their windows. */
  private workspace(number: number): Meta.Workspace {
    const manager = global.workspace_manager;
    while (manager.n_workspaces < number) manager.append_new_workspace(false, global.get_current_time());
    for (let index = 0; index < number; index++) (Main.wm as any).keepWorkspaceAlive(manager.get_workspace_by_index(index), PATIENCE);
    return manager.get_workspace_by_index(number - 1)!;
  }

  /** The places of an application still without a window. */
  awaited(app: string): Place[] {
    return this.places.filter(({ wanted, window }) => wanted.app === app && !window);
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
      const window = app.get_windows().find((other) => canTile(other) && !this.places.some((place) => place.window === other));
      if (!window) return;
      this.arrived(window);
      // A new window takes the keyboard by itself, not one that was only moved.
      if (window.located_on_workspace(global.workspace_manager.get_active_workspace())) window.activate(global.get_current_time());
    }
  }

  private arrived(window: Meta.Window | null): void {
    const { places } = this;
    if (!canTile(window) || places.some((place) => place.window === window)) return;
    const app = appOf(window);
    if (!app) return;
    const [place, ...others] = this.awaited(app);
    if (!place) return;
    place.window = window;
    this.settle(place);
    this.stack();
    if (others.length > 0) {
      this.tasks.timeout(`next-${app}`, NEXT, () => {
        if (this.places === places && this.awaited(app).length > 0) this.request(app);
      });
    } else if (places.every((other) => other.window)) this.stop();
  }

  /** Puts a window in its place, if it has arrived. */
  private settle({ wanted: { zone, maximized, frame }, screen, workspace, window }: Place): void {
    if (!window) return;
    const monitor = connectedScreens().find(({ id }) => id === screen)?.index ?? Main.layoutManager.primaryIndex;
    if (!window.located_on_workspace(workspace)) window.change_workspace(workspace);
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
    for (const { window } of this.places) window?.raise();
  }

  private stop(): void {
    this.scope.dispose();
    this.scope = new ResourceScope();
    this.places = [];
    this.tasks.cancel('patience');
  }
}
