import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** The keyboard shortcut of a menu entry, at the end of its row. */
@Component({selector: 'g-os-menu-accel', templateUrl: './menu-accel.gtpl'})
export class MenuAccel {
    readonly text = input('');
}

/** Adds the shortcut `text` at the end of a popup-menu item. */
export function addMenuAccel(item: St.Widget, text: string): void {
    const view = mountShellView(MenuAccel, {text});
    item.add_child(view.view.node);
}
