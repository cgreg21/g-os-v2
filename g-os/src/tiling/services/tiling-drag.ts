import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Mtk from 'gi://Mtk';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { TilePreview } from 'resource:///org/gnome/shell/ui/windowManager.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { cellsFrame, placeAt, type Place, type Rect } from '../models/tiles.ts';
import { canTile, type WindowTiles } from './window-tiles.ts';

const MOVES = new Set([Meta.GrabOp.MOVING, Meta.GrabOp.MOVING_UNCONSTRAINED, Meta.GrabOp.KEYBOARD_MOVING]);
/** A window held against an edge does not move with the pointer, which has no signal of its own: it is read this often. */
const PERIOD = 40;
/** Below this distance, in pixels, a press on the title bar is not a move. */
const THRESHOLD = 8;

interface Drag {
  readonly window: Meta.Window;
  readonly start: readonly [number, number];
  readonly timer: number;
  moved: boolean;
  /** The size to give back to a window that leaves its zone, until it is done. */
  restore: Rect | null;
  target: { readonly place: Place; readonly monitor: number } | null;
}

/** Shows the zone under the pointer while a window is dragged to an edge of the screen, and puts it there when it is dropped. */
export class TilingDrag {
  private readonly scope = new ResourceScope();
  private readonly preview = new TilePreview();
  private drag: Drag | null = null;

  constructor(
    private readonly tiles: WindowTiles,
    private readonly gap: () => number,
    private readonly placed: (monitor: number) => void,
  ) {
    this.scope.connect(global.display, 'grab-op-begin', (_display: unknown, window: unknown, op: unknown) => {
      this.begin(window as Meta.Window, op as Meta.GrabOp);
    });
    this.scope.connect(global.display, 'grab-op-end', () => this.end());
  }

  dispose(): void {
    this.scope.dispose();
    this.stop();
    this.preview.destroy();
  }

  private begin(window: Meta.Window | null, op: Meta.GrabOp): void {
    this.stop();
    if (!canTile(window)) return;
    if (!MOVES.has(op)) {
      this.tiles.forget(window);
      return;
    }
    const [x, y] = global.get_pointer();
    const timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, PERIOD, () => {
      this.follow();
      return GLib.SOURCE_CONTINUE;
    });
    this.drag = { window, start: [x, y], timer, moved: false, restore: null, target: null };
  }

  private follow(): void {
    const { drag } = this;
    if (!drag) return;
    const [x, y] = global.get_pointer();
    if (!drag.moved) {
      if (Math.hypot(x - drag.start[0], y - drag.start[1]) < THRESHOLD) return;
      drag.moved = true;
      // GNOME gives a maximized window its size back by itself.
      const maximized = drag.window.is_maximized();
      const restore = this.tiles.forget(drag.window);
      drag.restore = maximized ? null : restore;
      const frame = drag.window.get_frame_rect();
      // At once when the pointer stays over the smaller window, otherwise when it is dropped.
      if (drag.restore && x - frame.x < drag.restore.width) this.shrink(drag, frame.x);
    }
    const screen = Main.layoutManager.monitors.find((monitor) => x >= monitor.x && x < monitor.x + monitor.width
      && y >= monitor.y && y < monitor.y + monitor.height);
    const place = screen ? placeAt(x, y, screen) : null;
    drag.target = screen && place ? { place, monitor: screen.index } : null;
    this.show(drag);
  }

  private show({ window, target }: Drag): void {
    if (!target) {
      this.preview.close();
      return;
    }
    const area = Main.layoutManager.getWorkAreaForMonitor(target.monitor);
    const { x, y, width, height } = typeof target.place === 'string' ? area : cellsFrame(target.place, area, this.gap());
    this.preview.open(window, new Mtk.Rectangle({ x, y, width, height }), target.monitor);
  }

  private shrink(drag: Drag, x: number): void {
    const { width, height } = drag.restore!;
    drag.window.move_resize_frame(true, Math.round(x), drag.window.get_frame_rect().y, width, height);
    drag.restore = null;
  }

  private end(): void {
    const { drag } = this;
    this.stop();
    if (!drag?.moved) return;
    if (drag.target) {
      this.tiles.place(drag.window, drag.target.monitor, drag.target.place);
      if (typeof drag.target.place !== 'string') this.placed(drag.target.monitor);
    } else if (drag.restore) {
      const [x] = global.get_pointer();
      const frame = drag.window.get_frame_rect();
      this.shrink(drag, x - (x - frame.x) / frame.width * drag.restore.width);
    }
  }

  private stop(): void {
    if (this.drag) GLib.source_remove(this.drag.timer);
    this.drag = null;
    this.preview.close();
  }
}
