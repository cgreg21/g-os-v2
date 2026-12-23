import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import { registerUniqueClass } from '../../common/models/register-unique-class.ts';
import { barFit, type BarFit } from '../models/bar-fit.ts';

/**
 * Lays out the child of a top bar item that is shown (the widget, or the icon in its place), scaled down to the bar height. The size is computed when the stage asks
 * for it: the child asks for a new layout by itself when its content changes, so nothing listens to its size.
 * Setting a size from a size notification instead runs inside the layout pass and starts it again, endlessly.
 */
export const BarFitLayout = registerUniqueClass(GObject, 'GosBarFitLayout', class extends Clutter.LayoutManager {
  barHeight = 0;

  private shown(container: Clutter.Actor): Clutter.Actor | undefined {
    return container.get_children().find((child) => child.visible);
  }

  private fit(container: Clutter.Actor): BarFit | null {
    const child = this.shown(container);
    if (!child) return null;
    const [, width] = child.get_preferred_width(-1);
    const [, height] = child.get_preferred_height(Math.max(1, width));
    return barFit(width, height, this.barHeight);
  }

  vfunc_get_preferred_width(container: Clutter.Actor): [number, number] {
    const width = this.fit(container)?.itemWidth ?? 0;
    return [width, width];
  }

  vfunc_get_preferred_height(): [number, number] {
    return [this.barHeight, this.barHeight];
  }

  vfunc_allocate(container: Clutter.Actor): void {
    const fit = this.fit(container);
    if (!fit) return;
    const child = this.shown(container)!;
    child.set_pivot_point(0, 0);
    child.set_scale(fit.scale, fit.scale);
    child.allocate(new Clutter.ActorBox({ x1: 0, y1: 0, x2: fit.width, y2: fit.height }));
  }
});
