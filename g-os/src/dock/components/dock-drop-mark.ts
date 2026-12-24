import type St from 'gi://St';
import {Component} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** The line between two items of the Dock where what is dragged will go. Placed by its owner. */
@Component({selector: 'g-os-dock-drop-mark', templateUrl: './dock-drop-mark.gtpl'})
export class DockDropMark {
}

/** Creates the mark; the caller adds it to the chrome and destroys it. */
export function createDockDropMark(): St.Widget {
    return mountShellView(DockDropMark, {}).view.node as St.Widget;
}
