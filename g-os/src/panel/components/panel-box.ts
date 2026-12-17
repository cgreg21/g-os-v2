import {Component, input} from 'gnome-extension-framework/runtime';

/**
 * The `#panel` box of a bar. With the Shell's panel classes the theme draws it; a hidden copy gives the blur
 * the theme's style to read.
 */
@Component({selector: 'g-os-panel-box', templateUrl: './panel-box.gtpl'})
export class PanelBox {
    readonly styleClass = input('');
    readonly height = input(-1);
    readonly reactive = input(false);
    readonly visible = input(true);
}
