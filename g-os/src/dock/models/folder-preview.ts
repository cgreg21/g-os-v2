import type {FolderPresentation} from '../../common/models/app-folders.ts';

/** One preview icon: its picture, its position and its size inside the preview, in logical pixels. */
export interface PreviewCell {
    readonly key: number;
    readonly gicon: any | null;
    readonly x: number;
    readonly y: number;
    readonly size: number;
}

export interface FolderPreviewLayout {
    readonly width: number;
    readonly height: number;
    readonly cells: readonly PreviewCell[];
}

/** Columns of the grid for each number of applications. */
const COLUMNS: Record<number, number> = {1: 1, 4: 2, 6: 3, 9: 3};
/** Margin around each preview icon: the grid of four icons has always had it. */
const GAP = 2;
/** The mosaic shows at most four applications: one large icon and three small ones. */
const MOSAIC_CELLS = 4;
/** The offset stack shows at most three applications. */
const STACK_CELLS = 3;

/**
 * The position of every icon of an application folder's preview, from its presentation. The module has no GNOME
 * import, so the geometry is tested without GNOME; the Dock component only places the icons it is given.
 */
export function folderPreviewLayout(icons: readonly any[], presentation: FolderPresentation, iconSize: number): FolderPreviewLayout {
    if (presentation.layout === 1)
        return offsetStack(icons, presentation, iconSize);
    if (presentation.layout === 2)
        return mosaic(icons, iconSize);
    return grid(icons, presentation, iconSize);
}

function grid(icons: readonly any[], presentation: FolderPresentation, iconSize: number): FolderPreviewLayout {
    const columns = COLUMNS[presentation.count] ?? 2;
    const size = presentation.cellSize || Math.max(8, Math.floor(iconSize / columns) - 4);
    const pitch = size + 2 * GAP;
    const shown = icons.slice(0, presentation.count);
    // The preview is always a square, so that every folder has the height of an application: the icons are centred in it.
    const side = columns * pitch;
    const left = (side - Math.min(shown.length, columns) * pitch) / 2 + GAP;
    const top = (side - Math.ceil(shown.length / columns) * pitch) / 2 + GAP;
    const cells = shown.map((gicon, key) => ({
        key, gicon, size,
        x: (key % columns) * pitch + left,
        y: Math.floor(key / columns) * pitch + top,
    }));
    return {width: side, height: side, cells};
}

/** Icons overlapping from left to right, the last one on top, centred vertically. */
function offsetStack(icons: readonly any[], presentation: FolderPresentation, iconSize: number): FolderPreviewLayout {
    const shown = icons.slice(0, Math.min(STACK_CELLS, presentation.count));
    const size = presentation.cellSize || Math.round(iconSize * 0.62);
    const room = Math.max(0, iconSize - size);
    const step = shown.length > 1 ? room / (shown.length - 1) : 0;
    const y = Math.floor(room / 2);
    const cells = shown.map((gicon, key) => ({key, gicon, size, x: shown.length > 1 ? Math.round(key * step) : Math.round(room / 2), y}));
    return {width: iconSize, height: iconSize, cells};
}

/** One large icon on the left and up to three small ones stacked on the right. */
function mosaic(icons: readonly any[], iconSize: number): FolderPreviewLayout {
    const shown = icons.slice(0, MOSAIC_CELLS);
    const small = Math.floor((iconSize - 4 * GAP) / 3);
    const large = iconSize - small - 3 * GAP;
    const cells = shown.map((gicon, key) => key === 0
        ? {key, gicon, size: large, x: GAP, y: GAP}
        : {key, gicon, size: small, x: iconSize - small - GAP, y: GAP + (key - 1) * (small + GAP)});
    return {width: iconSize, height: iconSize, cells};
}
