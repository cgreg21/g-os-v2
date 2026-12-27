import Gio from 'gi://Gio';
import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {gioIcon, mountShellView} from 'gnome-extension-framework/ui';
import type {InputProps} from 'gnome-extension-framework/runtime';

/** A file of a Dock folder opened as a grid: its name under its icon. */
@Component({selector: 'g-os-dock-folder-item', templateUrl: './dock-folder-item.gtpl'})
export class DockFolderItem {
    readonly file = input<any>();
    readonly iconSize = input(48);
    /** 0 keeps the size of the theme. */
    readonly textSize = input(0);
    readonly showName = input(true);
    readonly onOpen = input<(file: any) => void>(() => {});

    icon(): Gio.Icon {
        return gioIcon(this.file().icon ?? (this.file().isDirectory ? 'folder' : 'text-x-generic'));
    }
}

/** Mounts a folder item; returns its button and its icon (destroying the button destroys the component). */
export function createDockFolderItem(inputs: InputProps<Pick<DockFolderItem, 'file' | 'iconSize' | 'onOpen'>> &
    Partial<InputProps<Pick<DockFolderItem, 'textSize' | 'showName'>>>) {
    const view = mountShellView(DockFolderItem, inputs as Record<string, unknown>);
    const button = view.view.node as St.Button & {folderEntryUri?: string};
    return {button, ...view.refs<{icon: St.Icon}>()};
}
