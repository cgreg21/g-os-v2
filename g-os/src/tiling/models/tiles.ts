export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Whether a value read from the settings is a rectangle. */
export function isRect(value: any): value is Rect {
  return [value?.x, value?.y, value?.width, value?.height].every(Number.isFinite) && value.width > 0 && value.height > 0;
}

/**
 * The zones are made of the cells of a grid: halves, thirds and two thirds of the width, on one or two rows. One resized
 * by hand may end between two cells.
 */
export const COLUMNS = 6;
export const ROWS = 2;
/** A zone, in cells. */
export type Cells = Rect;

/** Where a window goes: a zone, the whole screen, or back to its own size and place. */
export type Place = Cells | 'maximized' | 'floating';
export type Direction = 'left' | 'right' | 'up' | 'down';

const cells = (x: number, y: number, width: number, height: number): Cells => ({ x, y, width, height });
const HALF = 3;
const THIRD = 2;
/** The widths a repeated shortcut goes through. */
const NEXT_WIDTH: Readonly<Record<number, number>> = { [HALF]: THIRD, [THIRD]: 4, 4: HALF };

/** How close to an edge of the screen the pointer must be, in pixels. */
const EDGE = 12;
/** The part of the side edges that stands for a corner, at each end. */
const CORNER = 0.25;

const contains = (rect: Rect, x: number, y: number): boolean =>
  x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;

/** Whether two rectangles share a part of their surface. */
export const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * The zone a dragged window goes to: a half on the sides, a quarter in the corners, the whole screen at the top and a
 * third at the bottom. Null away from the edges.
 */
export function placeAt(x: number, y: number, screen: Rect): Place | null {
  if (!contains(screen, x, y)) return null;
  const across = (x - screen.x) / screen.width;
  const down = (y - screen.y) / screen.height;
  const left = x < screen.x + EDGE;
  if (left || x >= screen.x + screen.width - EDGE) {
    const column = left ? 0 : HALF;
    if (down < CORNER) return cells(column, 0, HALF, 1);
    return down >= 1 - CORNER ? cells(column, 1, HALF, 1) : cells(column, 0, HALF, ROWS);
  }
  if (y < screen.y + EDGE) return 'maximized';
  return y >= screen.y + screen.height - EDGE ? cells(Math.floor(across * 3) * THIRD, 0, THIRD, ROWS) : null;
}

/** Where a shortcut sends a window. Towards the side it already touches, it goes through the widths. */
export function nextPlace(current: Place, direction: Direction): Place {
  const zone = typeof current === 'string' ? null : current;
  switch (direction) {
    case 'left':
      if (!zone) return cells(0, 0, HALF, ROWS);
      return zone.x === 0 ? { ...zone, width: NEXT_WIDTH[zone.width] ?? HALF }
        : { ...zone, x: zone.width === THIRD ? Math.max(0, zone.x - THIRD) : 0 };
    case 'right': {
      if (!zone) return cells(HALF, 0, HALF, ROWS);
      const end = zone.x + zone.width;
      const width = end === COLUMNS ? NEXT_WIDTH[zone.width] ?? HALF : zone.width;
      return { ...zone, width, x: Math.min(COLUMNS - width, end < COLUMNS && width === THIRD ? zone.x + THIRD : COLUMNS) };
    }
    case 'up':
      if (!zone || (zone.height < ROWS && zone.y === 0)) return 'maximized';
      return zone.height === ROWS ? { ...zone, height: 1 } : { ...zone, y: 0, height: ROWS };
    case 'down':
      if (!zone || zone.y > 0) return 'floating';
      return zone.height === ROWS ? { ...zone, y: 1, height: 1 } : { ...zone, height: ROWS };
  }
}

/** Whether a zone touches the edge of the screen the Dock is on: 0 bottom, 1 left, 2 right. */
export function touchesDock(zone: Cells, dockPosition: number): boolean {
  if (dockPosition === 1) return zone.x === 0;
  return dockPosition === 2 ? zone.x + zone.width === COLUMNS : zone.y + zone.height === ROWS;
}

const SCREEN = cells(0, 0, COLUMNS, ROWS);

/** The largest part of a zone left free by others, the tallest one first; null when nothing useful is left. */
export function freeCells(taken: readonly Cells[], within: Cells = SCREEN): Cells | null {
  // The largest free zone always lies between edges of the others, or of the whole.
  const edges = (start: number, length: number, all: number[]) =>
    [...new Set([start, start + length, ...all])].filter((edge) => edge >= start && edge <= start + length).sort((a, b) => a - b);
  const xs = edges(within.x, within.width, taken.flatMap((zone) => [zone.x, zone.x + zone.width]));
  const ys = edges(within.y, within.height, taken.flatMap((zone) => [zone.y, zone.y + zone.height]));
  const pairs = (all: number[], shortest: number) => all.flatMap((start) => all.filter((end) => end - start >= shortest)
    .map((end) => [start, end - start] as const));
  const size = (zone: Cells) => zone.width * zone.height;
  return pairs(ys, ROWS / 4).flatMap(([y, height]) => pairs(xs, COLUMNS / 4).map(([x, width]) => cells(x, y, width, height)))
    .filter((zone) => !taken.some((other) => overlaps(zone, other)))
    .sort((a, b) => size(b) - size(a) || b.height - a.height)[0] ?? null;
}

/** The frame of a zone in the free area of a screen, with the same gap between the windows and around them. */
export function cellsFrame(zone: Cells, area: Rect, gap: number): Rect {
  const line = (start: number, length: number, index: number, count: number) => start + Math.round((length - gap) * index / count);
  const x = line(area.x, area.width, zone.x, COLUMNS) + gap;
  const y = line(area.y, area.height, zone.y, ROWS) + gap;
  return {
    x, y,
    width: line(area.x, area.width, zone.x + zone.width, COLUMNS) - x,
    height: line(area.y, area.height, zone.y + zone.height, ROWS) - y,
  };
}

/** The columns of the cards that fill a zone, and the width of a card. */
export function cardGrid(width: number, count: number): { columns: number; cardWidth: number } {
  const [spacing, wanted, largest] = [12, 200, 300];
  const columns = Math.max(1, Math.min(count, Math.floor((width + spacing) / (wanted + spacing))));
  return { columns, cardWidth: Math.min(largest, Math.floor((width - (columns - 1) * spacing) / columns)) };
}
