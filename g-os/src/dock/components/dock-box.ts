import {Component, input} from 'gnome-extension-framework/runtime';

/**
 * The frame of a Dock: the box of its items, the viewport of the magnification, the scroll view that GNOME
 * tracks as chrome, the strips along the screen edge and the theme background. Their content is added by the
 * Dock itself, after the scroll view is on stage.
 */
@Component({selector: 'g-os-dock-box', templateUrl: './dock-box.gtpl'})
export class DockBox {
    readonly vertical = input(false);
    readonly style = input('');
}
