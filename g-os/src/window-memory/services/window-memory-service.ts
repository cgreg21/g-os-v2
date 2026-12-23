import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { fromFraction, toFraction } from '../../tiling/models/window-layouts.ts';
import { connectedScreens } from '../../tiling/services/connected-screens.ts';
import { appOf } from '../../tiling/services/layout-windows.ts';
import type { TilingService } from '../../tiling/services/tiling-service.ts';
import { canTile, frameOf, zoneOf } from '../../tiling/services/window-tiles.ts';
import { readPlaces, withoutPlaces, withPlace } from '../models/window-places.ts';

const ENABLED = 'window-memory';
const WORKSPACE = 'window-memory-workspace';
const IGNORED = 'window-memory-ignored';
const PLACES = 'window-memory-places';
/** A window is still being moved or resized until this time without a change. */
const SETTLE = 2000;

/** Opens the first window of an application where the last one was: size, place, zone, screen and workspace. */
export class WindowMemoryService implements Service {
  private readonly scope = new ResourceScope();
  /** What runs only while the option is on. */
  private active = new ResourceScope();

  constructor(private readonly settings: SettingsService, private readonly tiling: TilingService) {}

  start(): void {
    this.settings.watch([ENABLED], () => this.sync(), this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.active.dispose();
  }

  private sync(): void {
    this.active.dispose();
    const active = this.active = new ResourceScope();
    if (!this.settings.bool(ENABLED)) {
      this.settings.setString(PLACES, '{}');
      return;
    }
    const forget = () => this.settings.setString(PLACES, JSON.stringify(withoutPlaces(readPlaces(this.settings.string(PLACES)), this.settings.strv(IGNORED))));
    this.settings.watch([IGNORED], forget, active);
    const tasks = createGLibTaskScheduler();
    const followed = new Map<Meta.Window, ResourceScope>();
    const changed = new Set<Meta.Window>();
    const save = () => {
      for (const window of changed) this.remember(window);
      changed.clear();
    };
    active.add(() => {
      save();
      tasks.destroy();
      for (const scope of followed.values()) scope.dispose();
    });
    const follow = (window: Meta.Window) => {
      const scope = new ResourceScope();
      followed.set(window, scope);
      for (const signal of ['position-changed', 'size-changed', 'workspace-changed']) {
        scope.connect(window, signal, () => {
          changed.add(window);
          tasks.timeout('save', SETTLE, save);
        });
      }
      scope.connect(window, 'unmanaging', () => {
        changed.delete(window);
        this.remember(window);
        followed.delete(window);
        scope.dispose();
      });
    };
    for (const actor of global.get_window_actors()) follow(actor.meta_window!);
    active.connect(global.display, 'window-created', (_display: unknown, window: unknown) => follow(window as Meta.Window));
    active.connect(global.window_manager, 'map', (_manager: unknown, actor: unknown) => {
      const window = (actor as Meta.WindowActor).meta_window;
      const workspace = window ? this.putBack(window) : 0;
      // The window is only given the keyboard after this signal.
      if (window && workspace > 0) tasks.idleOnce(`move-${window.get_id()}`, () => followed.has(window) && this.moveTo(window, workspace));
    });
  }

  /** The application of a window that has a place to remember: not a dialog, nor one the user left out. */
  private appOf(window: Meta.Window): string | null {
    const app = canTile(window) && !window.get_transient_for() ? appOf(window) : null;
    return app && !this.settings.strv(IGNORED).includes(app) ? app : null;
  }

  private remember(window: Meta.Window): void {
    const app = this.appOf(window);
    const monitor = window.get_monitor();
    if (!app || monitor < 0) return;
    this.settings.setString(PLACES, JSON.stringify(withPlace(readPlaces(this.settings.string(PLACES)), app, {
      screen: connectedScreens().find(({ index }) => index === monitor)?.id ?? '',
      workspace: window.is_on_all_workspaces() ? 0 : window.get_workspace().index() + 1,
      maximized: window.is_maximized(),
      zone: zoneOf(window),
      frame: toFraction(frameOf(window), Main.layoutManager.monitors[monitor]!),
    })));
  }

  /** Gives its place to a window; returns the workspace it still has to go to, or 0. */
  private putBack(window: Meta.Window): number {
    const app = this.appOf(window);
    const place = app ? readPlaces(this.settings.string(PLACES))[app] : undefined;
    // A layout has its own place for the window, and a second one would hide the first.
    if (!app || !place || this.tiling.awaits(app) || this.hasOther(window)) return 0;
    const monitor = connectedScreens().find(({ id }) => id === place.screen)?.index ?? window.get_monitor();
    const frame = place.frame && fromFraction(place.frame, Main.layoutManager.monitors[monitor]!);
    if (frame) {
      if (window.is_maximized()) window.unmaximize();
      window.move_resize_frame(false, frame.x, frame.y, frame.width, frame.height);
    } else if (window.get_monitor() !== monitor) window.move_to_monitor(monitor);
    if (place.zone) this.tiling.tiles?.place(window, monitor, place.zone, frame);
    if (place.maximized) window.maximize();
    return this.settings.bool(WORKSPACE) ? place.workspace : 0;
  }

  private hasOther(window: Meta.Window): boolean {
    return Shell.WindowTracker.get_default().get_window_app(window)!.get_windows().some((other) => other !== window && canTile(other));
  }

  /** Moves a window to its workspace, and shows it if the window has the keyboard. */
  private moveTo(window: Meta.Window, number: number): void {
    const manager = global.workspace_manager;
    const current = manager.get_active_workspace();
    // Opened on another workspace, it was sent there by the user.
    if (window.is_on_all_workspaces() || window.get_workspace() !== current) return;
    const workspace = manager.get_workspace_by_index(Math.min(number, manager.n_workspaces) - 1)!;
    // GNOME removes the workspaces left empty: from one to another, nothing would change.
    const alone = [current, workspace].every((one) => one.list_windows().every((other) => other === window || other.is_on_all_workspaces()));
    if (workspace === current || (alone && Meta.prefs_get_dynamic_workspaces())) return;
    // The overview holds the keyboard while it is shown.
    const focused = window.has_focus() || Main.overview.visible;
    window.change_workspace(workspace);
    if (focused) workspace.activate_with_focus(window, global.get_current_time());
  }
}
