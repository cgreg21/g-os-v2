/** Where the shelf is on the screen. Plain data, so it can be tested with Node. */

import { clamp } from 'gnome-extension-framework/runtime';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The choices of `shelf-side`, in order. */
export const RIGHT = 0;

export const SHELF_WIDTH = 280;
const SHELF_HEIGHT = 440;
/** The space left around it. */
const MARGIN = 8;
/** How close to the edge of the screen something has to be dragged. */
const EDGE = 12;

/** The frame of the shelf: against one side of the free area, as close as possible to a height. */
export function shelfFrame(area: Rect, side: number, y: number): Rect {
  const height = Math.min(SHELF_HEIGHT, area.height - 2 * MARGIN);
  return {
    x: side === RIGHT ? area.x + area.width - SHELF_WIDTH - MARGIN : area.x + MARGIN,
    y: Math.round(clamp(y - height / 2, area.y + MARGIN, area.y + area.height - height - MARGIN)),
    width: SHELF_WIDTH,
    height,
  };
}

/** Whether a point is against the side of the screen that opens the shelf. */
export const atEdge = (monitor: Rect, side: number, x: number): boolean =>
  side === RIGHT ? x >= monitor.x + monitor.width - EDGE : x < monitor.x + EDGE;

/** Whether a point is over a frame, or close to it. */
export const isOver = (frame: Rect, x: number, y: number): boolean =>
  x >= frame.x - 2 * MARGIN && x < frame.x + frame.width + 2 * MARGIN && y >= frame.y - 2 * MARGIN && y < frame.y + frame.height + 2 * MARGIN;
