/** Smallest size the icons are reduced to. A Dock that is still too long then scrolls. */
export const MINIMUM_FITTED_ICON_SIZE = 16;

export interface DockFitInput {
    /** The size the user chose: the icons never exceed it. */
    maximum: number;
    /** The size the Dock was measured with. */
    current: number;
    /** Padding on each side of an icon. */
    padding: number;
    /** Measured length of the whole row: items, spacing and margins. */
    length: number;
    /** Measured length of the items alone, the part that follows the icon size. */
    items: number;
    /** Longest row the screen can show. */
    limit: number;
    /** Room a reduced Dock keeps at each end for the icons that grow under the pointer, for an icon size. */
    headroom: (iconSize: number) => number;
}

/**
 * The largest icon size that shows every item of the Dock: the chosen one while the row fits, a smaller one
 * otherwise. Items that do not follow the icon size exactly may need another measure at the returned size.
 */
export function fittedIconSize({maximum, current, padding, length, items, limit, headroom}: DockFitInput): number {
    const growth = items / (current + padding * 2);
    if (!(growth > 0) || length + growth * (maximum - current) <= limit)
        return maximum;
    let size = maximum;
    while (size > MINIMUM_FITTED_ICON_SIZE && length + growth * (size - current) + headroom(size) * 2 > limit)
        size--;
    return size;
}
