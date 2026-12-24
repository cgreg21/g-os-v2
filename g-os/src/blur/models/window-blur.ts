/** Which application windows get a blur behind them. Plain data, so it can be tested with Node. */

import type { Area } from '../../core/models/backdrop-areas.ts';

export interface StackedWindow {
  readonly frame: Area;
  /** The workspace it is on; null when it is on all of them. */
  readonly workspace: number | null;
  readonly minimized: boolean;
  /** Whether the settings ask for a blur behind it. */
  readonly wanted: boolean;
}

const contains = (outer: Area, inner: Area): boolean => outer.x <= inner.x && outer.y <= inner.y
  && outer.x + outer.width >= inner.x + inner.width && outer.y + outer.height >= inner.y + inner.height;

/**
 * For each window of a stack, given bottom first, whether it gets a blur. One that is entirely under another
 * does not: its blur would cost as much as the others without being seen. A minimised one costs nothing.
 */
export const blurredWindows = (stack: readonly StackedWindow[]): boolean[] => stack.map((window, index) =>
  window.wanted && (window.minimized || !stack.slice(index + 1).some((above) => !above.minimized
    && (above.workspace === null || above.workspace === window.workspace) && contains(above.frame, window.frame))));
