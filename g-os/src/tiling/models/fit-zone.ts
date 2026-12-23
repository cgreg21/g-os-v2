import { COLUMNS, freeCells, overlaps, type Cells, type Direction, type Place } from './tiles.ts';

/** A hole narrower than the smallest zone, a third of the width on one row, is of no use to another window. */
const HOLE = { across: 2, down: 1 };

/** Whether a zone mostly lies in another one: the window that goes there covers it, and does not stand next to it. */
function covered(zone: Cells, by: Cells): boolean {
  const width = Math.min(zone.x + zone.width, by.x + by.width) - Math.max(zone.x, by.x);
  const height = Math.min(zone.y + zone.height, by.y + by.height) - Math.max(zone.y, by.y);
  return width > 0 && height > 0 && width * height > zone.width * zone.height / 2;
}

/** Moves the edges of a zone to its neighbours, over the holes that would be lost. */
function fillHoles({ x, y, width, height }: Cells, others: readonly Cells[]): Cells {
  let [left, right, top, bottom] = [x, x + width, y, y + height];
  /** The closest of the edges that lie before `from`, or `from` itself when the hole is large enough for a window. */
  const reach = (from: number, edges: number[], hole: number) => {
    const closest = Math.max(...edges.filter((edge) => edge <= from));
    return from - closest < hole ? closest : from;
  };
  const beside = others.filter((zone) => overlaps(zone, { x: 0, y: top, width: COLUMNS, height: bottom - top }));
  left = reach(left, beside.map((zone) => zone.x + zone.width), HOLE.across);
  right = -reach(-right, beside.map((zone) => -zone.x), HOLE.across);
  const facing = others.filter((zone) => zone.x < right && left < zone.x + zone.width);
  top = reach(top, facing.map((zone) => zone.y + zone.height), HOLE.down);
  bottom = -reach(-bottom, facing.map((zone) => -zone.y), HOLE.down);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** A zone fitted to the ones around it, which may have been resized by hand. As it was when they leave too little room. */
export function fitZone(zone: Cells, taken: readonly Cells[]): Cells {
  const others = taken.filter((other) => !covered(other, zone));
  const free = freeCells(others, zone);
  return free ? fillHoles(free, others) : zone;
}

/** Whether a shortcut only changes the width of a window, on the side it already touches: the width is then the one asked for. */
export function changesWidth(current: Place, direction: Direction): boolean {
  if (typeof current === 'string') return false;
  return direction === 'left' ? current.x === 0 : direction === 'right' && current.x + current.width === COLUMNS;
}
