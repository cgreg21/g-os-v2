import Gio from 'gi://Gio';
import {Component, input} from 'gnome-extension-framework/runtime';

/** A Dock button that is not an application: the launcher, a shortcut, a folder or a stack. Its child is its icon. */
@Component({selector: 'g-os-dock-button', templateUrl: './dock-button.gtpl'})
export class DockButton {
    readonly name = input('');
    readonly styleClass = input('');
    readonly gicon = input<Gio.Icon | null>(null);
    readonly fallbackGicon = input<Gio.Icon | null>(null);
    readonly iconSize = input(48);
    readonly padding = input(0);
}
