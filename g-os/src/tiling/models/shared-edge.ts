import { COLUMNS, ROWS, type Cells, type Rect } from './tiles.ts';

export type Side = 'left' | 'right' | 'top' | 'bottom';
export interface Size { readonly width: number; readonly height: number }

/** Edges are kept in fractions of a cell that add up exactly, so that two zones that touch can be told by their numbers. */
const STEP = 4096;
/** The smallest part of the screen a window is reduced to, whatever it accepts. */
const SMALLEST = 0.1;

/** One direction of the grid: where a zone starts, its length and the number of cells. */
interface Axis { readonly start: 'x' | 'y'; readonly length: 'width' | 'height'; readonly count: number }
const ACROSS: Axis = { start: 'x', length: 'width', count: COLUMNS };
const DOWN: Axis = { start: 'y', length: 'height', count: ROWS };
const axisOf = (side: Side): Axis => side === 'left' || side === 'right' ? ACROSS : DOWN;
const isStart = (side: Side): boolean => side === 'left' || side === 'top';

const startOf = (zone: Rect, axis: Axis): number => zone[axis.start];
const endOf = (zone: Rect, axis: Axis): number => zone[axis.start] + zone[axis.length];

/** The sides of a frame that moved. */
export function movedSides(before: Rect, after: Rect): Side[] {
  return (['left', 'right', 'top', 'bottom'] as const).filter((side) => {
    const edge = isStart(side) ? startOf : endOf;
    return edge(before, axisOf(side)) !== edge(after, axisOf(side));
  });
}

/** The zones that share an edge, directly or through one another: they have to move together to leave no hole. */
function sharing<K>(zones: ReadonlyMap<K, Cells>, first: K, edge: number, axis: Axis): K[] {
  const other = axis === ACROSS ? DOWN : ACROSS;
  const found = [first];
  for (const key of found) {
    const zone = zones.get(key)!;
    for (const [next, candidate] of zones) {
      const touches = startOf(candidate, axis) === edge || endOf(candidate, axis) === edge;
      const facing = startOf(candidate, other) < endOf(zone, other) && startOf(zone, other) < endOf(candidate, other);
      if (touches && facing && !found.includes(next)) found.push(next);
    }
  }
  return found;
}

/**
 * The zones once a window was resized by hand: the edges it pulled move, with those of the windows that touch them, as
 * far as the smallest size of each window allows.
 */
export function resizeZones<K>(
  zones: ReadonlyMap<K, Cells>, resized: K, sides: readonly Side[], frame: Rect, area: Rect, gap: number, smallest: (key: K) => Size,
): Map<K, Cells> {
  const result = new Map(zones);
  for (const side of sides) {
    const axis = axisOf(side);
    /** Pixels in a cell, the gap that goes with it included. */
    const cell = (area[axis.length] - gap) / axis.count;
    const zone = result.get(resized)!;
    const old = isStart(side) ? startOf(zone, axis) : endOf(zone, axis);
    const pulled = isStart(side) ? startOf(frame, axis) - gap : endOf(frame, axis);
    const shared = sharing(result, resized, old, axis);
    let [low, high] = [0, axis.count];
    for (const key of shared) {
      const other = result.get(key)!;
      const length = Math.max(axis.count * SMALLEST, (smallest(key)[axis.length] + gap) / cell);
      // A window that is already too small for its zone must not push the edge the other way.
      if (startOf(other, axis) === old) high = Math.min(high, Math.max(old, endOf(other, axis) - length));
      else low = Math.max(low, Math.min(old, startOf(other, axis) + length));
    }
    const edge = Math.round(Math.min(high, Math.max(low, (pulled - area[axis.start]) / cell)) * STEP) / STEP;
    for (const key of shared) {
      const other = result.get(key)!;
      const [start, end] = startOf(other, axis) === old ? [edge, endOf(other, axis)] : [startOf(other, axis), edge];
      result.set(key, { ...other, [axis.start]: start, [axis.length]: end - start });
    }
  }
  return result;
}
