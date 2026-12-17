import type Gio from 'gi://Gio';

export interface PreviewRow {
    readonly key: number;
    readonly cells: readonly {key: number; gicon: Gio.Icon | null}[];
}

/** The preview rows of a folder button: the icons of its first four apps, two by two. */
export function folderPreviewRows(icons: readonly (Gio.Icon | null)[]): PreviewRow[] {
    const cells = icons.slice(0, 4).map((gicon, key) => ({key, gicon}));
    return [0, 2].filter(start => start < cells.length).map(start => ({key: start, cells: cells.slice(start, start + 2)}));
}
