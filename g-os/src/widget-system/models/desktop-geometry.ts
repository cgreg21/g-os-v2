/**
 * Geometry of the desktop widgets in layout editing mode, in pixels relative to the origin of the work area.
 * Pure functions: no GNOME Shell import, so they run under `node --test`.
 */

/** Point of a widget that its position is measured from: the 4 corners, the 4 side centres and the centre. */
export type Anchor = 'tl' | 'tc' | 'tr' | 'ml' | 'mc' | 'mr' | 'bl' | 'bc' | 'br';

export const ANCHORS: readonly Anchor[] = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];

/** Horizontal and vertical position of each anchor, as a fraction of the widget size. */
const FRACTIONS: Readonly<Record<Anchor, readonly [number, number]>> = {
  tl: [0, 0], tc: [0.5, 0], tr: [1, 0],
  ml: [0, 0.5], mc: [0.5, 0.5], mr: [1, 0.5],
  bl: [0, 1], bc: [0.5, 1], br: [1, 1],
};

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Rect extends Point {
  readonly width: number;
  readonly height: number;
}

/** Where the anchor is stored: `column`/`row` are grid cells, `offsetX`/`offsetY` pixels within the cell. */
export interface StoredAnchor {
  readonly column: number;
  readonly row: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

export type Handle = readonly [-1 | 0 | 1, -1 | 0 | 1];

export function isAnchor(value: unknown): value is Anchor {
  return typeof value === 'string' && (ANCHORS as readonly string[]).includes(value);
}

export function anchorFraction(anchor: Anchor): readonly [number, number] {
  return FRACTIONS[anchor] ?? FRACTIONS.tl;
}

/** The anchor point of a rectangle. */
export function anchorPoint(rect: Rect, anchor: Anchor): Point {
  const [fx, fy] = anchorFraction(anchor);
  return {x: rect.x + fx * rect.width, y: rect.y + fy * rect.height};
}

/** The rectangle whose anchor point is `point`, for a widget of the given size. */
export function rectFromAnchor(point: Point, width: number, height: number, anchor: Anchor): Rect {
  const [fx, fy] = anchorFraction(anchor);
  return {x: point.x - fx * width, y: point.y - fy * height, width, height};
}

/** Stored form of an anchor point (relative to the work area) on a grid of `cell` pixels. */
export function storeAnchorPoint(point: Point, cell: number): StoredAnchor {
  const column = Math.max(0, Math.round(point.x / cell));
  const row = Math.max(0, Math.round(point.y / cell));
  return {
    column,
    row,
    offsetX: Math.round(point.x - column * cell),
    offsetY: Math.round(point.y - row * cell),
  };
}

/** The anchor point of a stored position. */
export function storedAnchorPoint(stored: StoredAnchor, cell: number): Point {
  return {x: stored.column * cell + stored.offsetX, y: stored.row * cell + stored.offsetY};
}

function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

/**
 * Snaps one coordinate of an anchor point: to the centre line of the work area when it is within `threshold`
 * pixels, otherwise to the nearest grid line.
 */
function snapAxis(value: number, centre: number, cell: number, threshold: number): number {
  if (Math.abs(value - centre) <= threshold)
    return centre;
  return Math.round(value / cell) * cell;
}

/**
 * Snaps an anchor point to the grid, and to the centre lines of the work area (`size`) when it is close to them.
 */
export function snapAnchor(point: Point, size: {width: number; height: number}, cell: number, threshold = 8): Point {
  return {
    x: snapAxis(point.x, size.width / 2, cell, threshold),
    y: snapAxis(point.y, size.height / 2, cell, threshold),
  };
}

/**
 * Keeps a widget of `width`×`height` inside a work area of `size` when its anchor point is at `point`.
 */
export function fitAnchor(point: Point, width: number, height: number, anchor: Anchor,
  size: {width: number; height: number}): Point {
  const [fx, fy] = anchorFraction(anchor);
  return {
    x: clamp(point.x, fx * width, Math.max(fx * width, size.width - width + fx * width)),
    y: clamp(point.y, fy * height, Math.max(fy * height, size.height - height + fy * height)),
  };
}

/** The point of the nine anchors nearest to `pointer`, for the widget `rect`. */
export function nearestAnchor(pointer: Point, rect: Rect): Anchor {
  let best: Anchor = 'tl';
  let bestDistance = Infinity;
  for (const anchor of ANCHORS) {
    const point = anchorPoint(rect, anchor);
    const distance = (point.x - pointer.x) ** 2 + (point.y - pointer.y) ** 2;
    if (distance < bestDistance) {
      best = anchor;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * The rectangle after dragging one of its handles to `pointer`. The edges that move snap to grid lines, the
 * opposite edges stay where they are, and the sizes never go below `minimum` nor outside the work area.
 */
export function resizeRect(rect: Rect, handle: Handle, pointer: Point, cell: number,
  minimum: {width: number; height: number}, size: {width: number; height: number}): Rect {
  const [hx, hy] = handle;
  const gridWidth = Math.floor(size.width / cell) * cell;
  const gridHeight = Math.floor(size.height / cell) * cell;
  const snap = (value: number): number => Math.round(value / cell) * cell;
  let left = rect.x;
  let right = rect.x + rect.width;
  let top = rect.y;
  let bottom = rect.y + rect.height;
  if (hx < 0)
    left = clamp(snap(pointer.x), 0, Math.max(0, right - minimum.width));
  else if (hx > 0)
    right = clamp(snap(pointer.x), Math.min(gridWidth, left + minimum.width), gridWidth);
  if (hy < 0)
    top = clamp(snap(pointer.y), 0, Math.max(0, bottom - minimum.height));
  else if (hy > 0)
    bottom = clamp(snap(pointer.y), Math.min(gridHeight, top + minimum.height), gridHeight);
  return {x: left, y: top, width: right - left, height: bottom - top};
}

/** The size of the invisible zones that resize a widget, on its edges and corners. */
export const ZONE_SIZE = 12;
/** x and y direction of each zone: -1 for the left or top edge, 1 for the right or bottom edge. */
const HANDLES: readonly Handle[] = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

/** The eight resize zones of a widget: its corners, then what is left of its edges. */
export function resizeZones(width: number, height: number): (Rect & {handle: Handle})[] {
  const along = (direction: number, length: number): [number, number] =>
    direction === 0 ? [ZONE_SIZE, Math.max(0, length - 2 * ZONE_SIZE)] : [direction < 0 ? 0 : Math.round(length - ZONE_SIZE), ZONE_SIZE];
  return HANDLES.map((handle) => {
    const [x, zoneWidth] = along(handle[0], width);
    const [y, zoneHeight] = along(handle[1], height);
    return { handle, x, y, width: zoneWidth, height: zoneHeight };
  });
}
