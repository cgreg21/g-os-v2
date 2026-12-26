import { clamp } from 'gnome-extension-framework/runtime';
import { anchorFraction } from './desktop-geometry.ts';
import { placedOn } from './equivalent-place.ts';
import { cellSize, type Area, type WidgetInstance } from './instances.ts';

/** A place of the grid, and the work area it is on. */
export type FreeCell = Required<Pick<WidgetInstance, 'column' | 'row' | 'areaWidth' | 'areaHeight'>>;

/** Top-left grid cell of a desktop instance, from its anchor (the cell its rectangle starts in). */
function topLeftCell(instance: WidgetInstance, cell: number): {column: number; row: number} {
  const [fx, fy] = anchorFraction(instance.anchor ?? 'tl');
  return {
    column: Math.round((instance.column * cell + (instance.offsetX ?? 0) - fx * instance.columns * cell) / cell),
    row: Math.round((instance.row * cell + (instance.offsetY ?? 0) - fy * instance.rows * cell) / cell),
  };
}

/** First free grid cell for a `columns`×`rows` widget on `monitor`, or null when the screen is full. */
export function nextWidgetGridCell(instances: readonly WidgetInstance[], monitor: string, columns: number, rows: number,
  grid: number, width: number, height: number): FreeCell | null {
  const cell = cellSize(grid);
  const columnCount = clamp(Math.floor(width / cell), 1, 1024);
  const rowCount = clamp(Math.floor(height / cell), 1, 1024);
  const spanX = Math.min(columns, columnCount);
  const spanY = Math.min(rows, rowCount);
  const there = instances.filter((instance) => instance.enabled && instance.target === 'desktop' && instance.monitor === monitor);
  const occupied = [...placedOn(there, { width, height }, grid).values()]
    .map((instance) => ({...topLeftCell(instance, cell), columns: instance.columns, rows: instance.rows}));
  for (let row = 0; row <= rowCount - spanY; row++) {
    for (let column = 0; column <= columnCount - spanX; column++) {
      if (occupied.every((other) => column + spanX <= other.column || column >= other.column + other.columns
        || row + spanY <= other.row || row >= other.row + other.rows)) return { column, row, areaWidth: width, areaHeight: height };
    }
  }
  return null;
}

/** Copy of an instance with a new id, unlocked and placed on the first free cell of its monitor. */
export function duplicateWidgetInstance(instance: WidgetInstance, instances: readonly WidgetInstance[],
  monitors: readonly { id: string; workArea?: Area; width: number; height: number }[], grid: number, id: string): WidgetInstance | null {
  const copy: WidgetInstance = { ...instance, id, stack: undefined, config: JSON.parse(JSON.stringify(instance.config ?? {})), locked: false, enabled: true };
  if (copy.target !== 'desktop') return copy;
  // The copy is placed by its top-left cell, which is found below.
  const duplicate: WidgetInstance = {...copy, anchor: 'tl', offsetX: 0, offsetY: 0};
  const monitor = monitors.find((value) => value.id === duplicate.monitor);
  const area = monitor?.workArea ?? monitor;
  if (!area || !Number.isFinite(area.width) || !Number.isFinite(area.height)) return null;
  const cell = nextWidgetGridCell(instances, duplicate.monitor, duplicate.columns, duplicate.rows, grid, area.width, area.height);
  return cell ? { ...duplicate, ...cell } : null;
}
