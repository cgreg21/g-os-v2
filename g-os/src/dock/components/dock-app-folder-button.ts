import {Component, input} from 'gnome-extension-framework/runtime';
import type {PreviewRow} from '../services/folder-preview.ts';
import {gioIcon} from 'gnome-extension-framework/ui';

/** The Dock button of an application folder without an icon of its own: its first four apps, two by two. */
@Component({selector: 'g-os-dock-app-folder-button', templateUrl: './dock-app-folder-button.gtpl'})
export class DockAppFolderButton {
    readonly name = input('');
    readonly iconSize = input(48);
    readonly padding = input(0);
    readonly rows = input<readonly PreviewRow[]>([]);
    readonly fallbackGicon = gioIcon('application-x-executable');

    cellSize(): number {
        return Math.floor(this.iconSize() / 2) - 4;
    }
}
