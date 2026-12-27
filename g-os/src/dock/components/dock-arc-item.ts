import type Gio from 'gi://Gio';
import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import type {InputProps} from 'gnome-extension-framework/runtime';
import {gioIcon, mountShellView} from 'gnome-extension-framework/ui';

/** An item of a Dock folder opened as an arc: its icon, on a disc with the background of a menu. */
@Component({selector: 'g-os-dock-arc-item', templateUrl: './dock-arc-item.gtpl'})
export class DockArcItem {
    readonly name = input('');
    readonly icon = input<Gio.Icon | string>('text-x-generic');
    readonly iconSize = input(48);
    readonly size = input(68);
    readonly open = input<() => void>(() => {});

    gicon(): Gio.Icon {
        return gioIcon(this.icon());
    }
}

/** Mounts an item; returns its button and its parts (destroying the button destroys the component). */
export function createDockArcItem(inputs: InputProps<DockArcItem>) {
    const view = mountShellView(DockArcItem, inputs as Record<string, unknown>);
    return {button: view.view.node as St.Button, ...view.refs<{surface: St.Bin; picture: St.Widget; icon: St.Icon}>()};
}
