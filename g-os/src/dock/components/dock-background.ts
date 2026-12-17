import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';

/** The Dash background of the theme (`#dash .dash-background`): one copy to read the style, one to show it. */
@Component({selector: 'g-os-dock-background', templateUrl: './dock-background.gtpl'})
export class DockBackground {
    readonly visible = input(true);
    readonly parts = {theme: null as St.Widget | null, surface: null as St.Widget | null};
    readonly refs = {
        theme: (widget: St.Widget) => { this.parts.theme = widget; },
        surface: (widget: St.Widget) => { this.parts.surface = widget; },
    };
}
