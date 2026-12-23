import type Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { movedSides, resizeZones, type Size } from '../models/shared-edge.ts';
import type { Cells, Rect } from '../models/tiles.ts';
import { frameOf, MOVES, type WindowTiles } from './window-tiles.ts';

interface Resize {
  readonly window: Meta.Window;
  readonly start: Rect;
  readonly area: Rect;
  /** The zones before the resize: each step starts from them, so that a window gets its place back when the edge does. */
  readonly zones: ReadonlyMap<Meta.Window, Cells>;
  readonly scope: ResourceScope;
}

const smallest = (window: Meta.Window): Size => {
  const [, width, height] = window.get_min_size();
  return { width, height };
};

/** When an edge of a window in a zone is pulled, moves the windows on the other side of this edge along with it. */
export class TilingResize {
  private readonly scope = new ResourceScope();
  private resize: Resize | null = null;

  constructor(private readonly tiles: WindowTiles, private readonly gap: () => number) {
    this.scope.connect(global.display, 'grab-op-begin', (_display: unknown, window: unknown, op: unknown) => {
      this.stop();
      if (!MOVES.has(op as Meta.GrabOp)) this.begin(window as Meta.Window | null);
    });
    this.scope.connect(global.display, 'grab-op-end', () => {
      const { resize } = this;
      this.stop();
      // The window itself too: it may have been pulled further than its neighbours allow.
      if (resize) this.apply(resize, null);
    });
  }

  dispose(): void {
    this.scope.dispose();
    this.stop();
  }

  private begin(window: Meta.Window | null): void {
    if (!window || typeof this.tiles.placeOf(window) === 'string') return;
    const monitor = window.get_monitor();
    const zones = this.tiles.visible(monitor);
    if (!zones.has(window)) return;
    const scope = new ResourceScope();
    const resize = { window, start: frameOf(window), area: Main.layoutManager.getWorkAreaForMonitor(monitor), zones, scope };
    this.resize = resize;
    scope.connect(window, 'size-changed', () => this.apply(resize, window));
    scope.connect(window, 'unmanaging', () => this.stop());
  }

  private apply({ window, start, area, zones }: Resize, held: Meta.Window | null): void {
    const frame = frameOf(window);
    const sides = movedSides(start, frame);
    this.tiles.update(resizeZones(zones, window, sides, frame, area, this.gap(), smallest), held);
  }

  private stop(): void {
    this.resize?.scope.dispose();
    this.resize = null;
  }
}
