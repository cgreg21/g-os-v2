import Gio from 'gi://Gio';
import Pango from 'gi://Pango';
import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import type {InputProps} from 'gnome-extension-framework/runtime';

/** A file of a Dock folder or stack menu: its icon and its name, side by side in a stack (fan), stacked in a grid. */
@Component({selector: 'g-os-dock-folder-item', templateUrl: './dock-folder-item.gtpl'})
export class DockFolderItem {
    readonly file = input<any>();
    readonly fan = input(false);
    readonly iconSize = input(48);
    readonly textSize = input(0);
    readonly onOpen = input<(file: any) => void>(() => {});
    label: St.Label | null = null;
    iconActor: St.Icon | null = null;

    readonly refs = {
        label: (label: St.Label) => {
            label.clutter_text.ellipsize = Pango.EllipsizeMode.END;
            this.label = label;
        },
        icon: (icon: St.Icon) => { this.iconActor = icon; },
    };

    icon(): Gio.Icon {
        return this.file().icon ?? new Gio.ThemedIcon({name: this.file().isDirectory ? 'folder' : 'text-x-generic'});
    }

    labelClass(): string {
        return `g-os-dock-folder-item-label g-os-folder-text-size-${this.textSize()}`;
    }
}

/** Mounts a folder item; returns its button, label and icon (destroying the button destroys the component). */
export function createDockFolderItem(inputs: InputProps<Pick<DockFolderItem, 'file' | 'fan' | 'iconSize' | 'textSize' | 'onOpen'>>) {
    const view = mountShellView(DockFolderItem, inputs as Record<string, unknown>);
    const button = view.view.node as St.Button & {folderEntryUri?: string};
    return {button, label: view.instance.label!, icon: view.instance.iconActor!};
}
