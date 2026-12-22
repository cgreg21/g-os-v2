import {Component, input} from 'gnome-extension-framework/runtime';

/** The Dash background of the theme (`#dash .dash-background`): one copy to read the style, one to show it. */
@Component({selector: 'g-os-dock-background', templateUrl: './dock-background.gtpl'})
export class DockBackground {
    readonly visible = input(true);
}
