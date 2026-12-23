import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { isFirefoxPipWindow } from '../../core/models/pip-window.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import { fitZone } from '../models/fit-zone.ts';
import { cellsFrame, overlaps, type Cells, type Place, type Rect } from '../models/tiles.ts';

/** The grabs that move a window; the others resize it. */
export const MOVES: ReadonlySet<Meta.GrabOp> = new Set([Meta.GrabOp.MOVING, Meta.GrabOp.MOVING_UNCONSTRAINED, Meta.GrabOp.KEYBOARD_MOVING]);

interface Tile {
  readonly cells: Cells;
  /** The size and place the window had before; null when it was maximized, and GNOME alone knew them. */
  readonly restore: Rect | null;
}

/** Outside the service: locking the screen stops the extension, but leaves the windows where they are. */
const tiles = new Map<Meta.Window, Tile>();

/** The zone of a window, whatever became of it since: it may be maximized or minimized. */
export const zoneOf = (window: Meta.Window): Cells | null => tiles.get(window)?.cells ?? null;

export const frameOf = (window: Meta.Window): Rect => {
  const { x, y, width, height } = window.get_frame_rect();
  return { x, y, width, height };
};

/** An ordinary window, which can be resized. */
export function canTile(window: Meta.Window | null): window is Meta.Window {
  return window !== null && window.window_type === Meta.WindowType.NORMAL && window.resizeable && !window.fullscreen
    && !window.skip_taskbar && !isFirefoxPipWindow(window.wm_class, window.title);
}

/** The windows put in zones. They follow the free area of their screen, which changes with the Dock and the bar. */
export class WindowTiles {
  private readonly scope = new ResourceScope();
  private readonly tasks = createGLibTaskScheduler();
  private readonly watched = new Map<Meta.Window, ResourceScope>();

  constructor(private readonly gap: () => number) {
    const alive = new Set(global.get_window_actors().map((actor) => actor.get_meta_window()));
    for (const window of [...tiles.keys()]) {
      if (alive.has(window)) this.watch(window);
      else tiles.delete(window);
    }
    this.scope.connect(global.display, 'workareas-changed', () => this.tasks.idleOnce('layout', () => this.layoutAll()));
  }

  /** Forgets the zones too, unless the extension only stops for the lock screen. */
  dispose(forget: boolean): void {
    this.tasks.destroy();
    this.scope.dispose();
    for (const scope of this.watched.values()) scope.dispose();
    this.watched.clear();
    if (forget) tiles.clear();
  }

  placeOf(window: Meta.Window): Place {
    return window.is_maximized() ? 'maximized' : tiles.get(window)?.cells ?? 'floating';
  }

  /** A place fitted to the windows already in zones on a screen. */
  fit(window: Meta.Window, monitor: number, place: Place): Place {
    return typeof place === 'string' ? place : fitZone(place, [...this.visible(monitor, window).values()]);
  }

  /** `before` is the size and place to give back later, when they are not the current ones. */
  place(window: Meta.Window, monitor: number, place: Place, before: Rect | null = null): void {
    if (place === 'floating') this.float(window);
    else if (place === 'maximized') {
      if (window.get_monitor() !== monitor) window.move_to_monitor(monitor);
      window.maximize();
    } else {
      const restore = tiles.has(window) ? tiles.get(window)!.restore : before ?? (window.is_maximized() ? null : frameOf(window));
      if (window.is_maximized()) window.unmaximize();
      tiles.set(window, { cells: place, restore });
      this.watch(window);
      this.layout(window, place, monitor);
    }
  }

  /** Gives their new zones to windows, but leaves alone the one held by the pointer. */
  update(zones: ReadonlyMap<Meta.Window, Cells>, held: Meta.Window | null): void {
    for (const [window, cells] of zones) {
      const tile = tiles.get(window);
      if (!tile || tile.cells === cells) continue;
      tiles.set(window, { ...tile, cells });
      if (window !== held) this.layout(window, cells, window.get_monitor());
    }
  }

  /** Forgets the zone of a window that is moved by hand; returns the size it had before, if known. */
  forget(window: Meta.Window): Rect | null {
    const restore = tiles.get(window)?.restore ?? null;
    tiles.delete(window);
    this.watched.get(window)?.dispose();
    this.watched.delete(window);
    return restore;
  }

  /** Applies the gap and the free area again. */
  layoutAll(): void {
    for (const [window, { cells }] of tiles) {
      if (!window.is_maximized() && !window.fullscreen && window.get_monitor() >= 0) this.layout(window, cells, window.get_monitor());
    }
  }

  /** The zones that can be seen on a screen: not those of windows hidden behind a floating one. As if `moving` was not there. */
  visible(monitor: number, moving: Meta.Window | null = null): Map<Meta.Window, Cells> {
    const workspace = global.workspace_manager.get_active_workspace();
    const shown = global.display.sort_windows_by_stacking(global.get_window_actors().map((actor) => actor.get_meta_window()!))
      .filter((window) => window !== moving && !window.minimized && window.get_monitor() === monitor && window.located_on_workspace(workspace)
        && window.window_type === Meta.WindowType.NORMAL);
    const found = new Map<Meta.Window, Cells>();
    shown.forEach((window, index) => {
      const tile = tiles.get(window);
      if (!tile || window.is_maximized()) return;
      const { x, y, width, height } = window.get_frame_rect();
      const middle = { x: x + width / 2, y: y + height / 2, width: 1, height: 1 };
      const hidden = shown.slice(index + 1).some((above) => (!tiles.has(above) || above.is_maximized())
        && overlaps(above.get_frame_rect(), middle));
      if (!hidden) found.set(window, tile.cells);
    });
    return found;
  }

  private float(window: Meta.Window): void {
    if (window.is_maximized()) {
      window.unmaximize();
      return;
    }
    if (!tiles.has(window)) return;
    const area = window.get_work_area_current_monitor();
    const [width, height] = [Math.round(area.width * 2 / 3), Math.round(area.height * 2 / 3)];
    const frame = this.forget(window) ?? {
      x: area.x + Math.round((area.width - width) / 2), y: area.y + Math.round((area.height - height) / 2), width, height,
    };
    window.move_resize_frame(false, frame.x, frame.y, frame.width, frame.height);
  }

  private layout(window: Meta.Window, cells: Cells, monitor: number): void {
    const { x, y, width, height } = cellsFrame(cells, Main.layoutManager.getWorkAreaForMonitor(monitor), this.gap());
    window.move_resize_frame(false, x, y, width, height);
  }

  private watch(window: Meta.Window): void {
    if (this.watched.has(window)) return;
    const scope = new ResourceScope();
    scope.connect(window, 'unmanaged', () => this.forget(window));
    this.watched.set(window, scope);
  }
}
