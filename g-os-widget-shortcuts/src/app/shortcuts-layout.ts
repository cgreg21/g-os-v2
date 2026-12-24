/** The layout of the tiles, kept apart from GJS so it can be tested with Node. */
import type { CompactFormat, CompactView } from '../../../g-os/types/compact-view.js';
import type { LaunchItem } from '../../../g-os/types/launch-items.js';

export type TileSize = 'small' | 'medium' | 'large';

interface TileShape {
  readonly icon: number;
  /** The least width of a tile. */
  readonly width: number;
}

const SHAPES: Readonly<Record<TileSize, TileShape>> = {
  small: { icon: 24, width: 54 },
  medium: { icon: 32, width: 68 },
  large: { icon: 48, width: 92 },
};
/** Between two tiles, as in widget.css. */
export const GAP = 6;
/** Above and below what a tile holds, and the line of its name. */
const TILE_PADDING = 16;
const LABEL = 20;
/** A tile grows with its card up to a point. */
const GROWTH = 1.6;

export interface TileGrid {
  readonly icon: number;
  readonly columns: number;
  readonly width: number;
  readonly height: number;
  /** How many tiles there is room for. */
  readonly shown: number;
}

/** Shares a room between `count` tiles, in pixels; without a height, as in a menu, every tile has its place. */
export function tileGrid(count: number, size: TileSize, labels: boolean, width: number, height: number | null): TileGrid {
  const { icon, width: least } = SHAPES[size];
  const most = Math.max(1, Math.floor((width + GAP) / (least + GAP)));
  const wanted = Math.max(1, Math.ceil(count / most));
  const lowest = icon + TILE_PADDING + (labels ? LABEL : 0);
  const rows = height === null ? wanted : Math.max(1, Math.min(wanted, Math.floor((height + GAP) / (lowest + GAP))));
  // The lines are as even as they can be: four tiles make two and two, not three and one.
  const columns = rows < wanted ? most : Math.max(1, Math.ceil(count / rows));
  const share = height === null ? lowest : Math.floor((height - GAP * (rows - 1)) / rows);
  return { icon, columns, width: Math.floor((width - GAP * (columns - 1)) / columns), height: Math.min(share, Math.round(lowest * GROWTH)), shown: rows * columns };
}

export interface TileRow {
  readonly key: number;
  readonly items: readonly LaunchItem[];
}

export function tileRows(items: readonly LaunchItem[], { columns, shown }: TileGrid): TileRow[] {
  const visible = items.slice(0, shown);
  return Array.from({ length: Math.ceil(visible.length / columns) }, (_, row) => ({ key: row, items: visible.slice(row * columns, (row + 1) * columns) }));
}

const TITLE = 'Raccourcis';
const ICON = 'view-app-grid-symbolic';
/** The buttons the large format of the Dock has room for. */
const DOCK_BUTTONS = 4;

/**
 * The bar and the square format show one icon, whose click opens all the tiles. The large format has a button for each
 * shortcut; when there are too many, the icon comes first and the click on it opens the others.
 */
export function shortcutsCompact(items: readonly LaunchItem[], format: CompactFormat): CompactView {
  const grid = [{ icon: ICON }];
  if (format !== 'large') return { pictures: grid, name: TITLE };
  if (items.length === 0) return { pictures: grid, title: TITLE, detail: 'Aucun raccourci' };
  const all = items.length <= DOCK_BUTTONS;
  return {
    pictures: all ? [] : grid, name: TITLE,
    controls: items.slice(0, all ? DOCK_BUTTONS : DOCK_BUTTONS - 1).map(({ name, gicon, run }) => ({ icon: ICON, gicon, name, run })),
  };
}
