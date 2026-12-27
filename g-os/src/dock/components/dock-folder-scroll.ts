import type Clutter from 'gi://Clutter';
import {Component, input} from 'gnome-extension-framework/runtime';

/** Scrolls a folder view that is taller or wider than the screen allows; 0 keeps that direction unscrolled. */
@Component({selector: 'g-os-dock-folder-scroll', templateUrl: './dock-folder-scroll.gtpl'})
export class DockFolderScroll {
    readonly content = input<Clutter.Actor | null>(null);
    readonly width = input(0);
    readonly height = input(0);
    /** As high as its content, up to this height; 0 for none. */
    readonly maxHeight = input(0);
    /** The scroll bar goes over the content instead of beside it. */
    readonly overlay = input(false);
}
