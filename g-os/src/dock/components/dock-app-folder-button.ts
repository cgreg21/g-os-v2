import Gio from 'gi://Gio';
import {Component, input} from 'gnome-extension-framework/runtime';

interface PreviewRow {
    readonly key: number;
    readonly cells: readonly {key: number; gicon: Gio.Icon | null}[];
}

/** The Dock button of an application folder without an icon of its own: its first four apps, two by two. */
@Component({selector: 'g-os-dock-app-folder-button', templateUrl: './dock-app-folder-button.gtpl'})
export class DockAppFolderButton {
    readonly name = input('');
    readonly iconSize = input(48);
    readonly padding = input(0);
    readonly rows = input<readonly PreviewRow[]>([]);
    readonly fallbackGicon = new Gio.ThemedIcon({name: 'application-x-executable'});

    cellSize(): number {
        return Math.floor(this.iconSize() / 2) - 4;
    }
}

/** The preview rows of a folder button: the icons of its first four apps, two by two. */
export function folderPreviewRows(icons: readonly (Gio.Icon | null)[]): PreviewRow[] {
    const cells = icons.slice(0, 4).map((gicon, key) => ({key, gicon}));
    return [0, 2].filter(start => start < cells.length).map(start => ({key: start, cells: cells.slice(start, start + 2)}));
}
