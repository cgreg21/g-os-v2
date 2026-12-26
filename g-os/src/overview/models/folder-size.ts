/** The sizes that GNOME tries for the icons, the largest first. */
export const ICON_SIZES = [96, 64, 48, 32, 24, 16];

export interface FolderParts {
  /** The number of applications. */
  readonly count: number;
  /** The most that GNOME puts on a page. */
  readonly columnsPerPage: number;
  readonly rowsPerPage: number;
  /** The side of the square that an application takes, and what separates two of them. */
  readonly item: number;
  readonly columnSpacing: number;
  readonly rowSpacing: number;
  /** The margins of the theme around the grid, both sides together. */
  readonly marginX: number;
  readonly marginY: number;
  /** The title and its button. */
  readonly header: { readonly width: number; readonly height: number };
  /** What only a folder of several pages shows: an arrow on each side, and the dots under the grid. */
  readonly arrow: number;
  readonly dots: number;
}

export interface FolderSize {
  /** What the applications take, with the margins of the theme. */
  readonly grid: number;
  readonly width: number;
  readonly height: number;
}

/** The smallest folder that shows its applications: as many columns and rows as they fill, and nothing for pages it does not have. */
export function folderSize(parts: FolderParts): FolderSize {
  const { count, columnsPerPage, rowsPerPage, item, columnSpacing, rowSpacing, marginX, marginY, header, arrow, dots } = parts;
  const paged = count > columnsPerPage * rowsPerPage;
  const columns = Math.min(columnsPerPage, Math.max(1, count));
  const rows = Math.min(rowsPerPage, Math.max(1, Math.ceil(count / columnsPerPage)));
  const grid = columns * item + (columns - 1) * columnSpacing + marginX;
  return {
    grid,
    width: Math.ceil(Math.max(grid + (paged ? 2 * arrow : 0), header.width)),
    height: Math.ceil(header.height + rows * item + (rows - 1) * rowSpacing + marginY + (paged ? dots : 0)),
  };
}
