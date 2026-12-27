import type St from 'gi://St';
import {Component} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** What goes behind the name of a selected icon: the background of a menu, as behind the names of a pile. Its owner places it. */
@Component({selector: 'g-os-icon-name-surface', templateUrl: './icon-name-surface.gtpl'})
export class IconNameSurface {}

export function createIconNameSurface(): St.Widget {
    return mountShellView(IconNameSurface).view.node as St.Widget;
}
