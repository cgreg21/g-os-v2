import {Component, input} from 'gnome-extension-framework/runtime';

/** An invisible strip: the space reserved for the Dock, or (reactive) the edge that reveals a hidden Dock. */
@Component({selector: 'g-os-dock-strip', templateUrl: './dock-strip.gtpl'})
export class DockStrip {
    readonly reactive = input(false);
    readonly size = input(-1);
}
