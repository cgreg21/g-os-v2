import Gio from 'gi://Gio';
import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import type {InputProps} from 'gnome-extension-framework/runtime';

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

/** Creates a Dock button (destroying it destroys the component); `icon` is a themed icon name or a GIcon. */
export function createDockButton<T = Record<string, any>>({icon, ...inputs}: InputProps<Omit<Pick<DockButton, 'name' | 'styleClass' |
    'fallbackGicon' | 'iconSize' | 'padding'>, never>> & {icon: string | Gio.Icon}): St.Button & T {
    const gicon = typeof icon === 'string' ? new Gio.ThemedIcon({name: icon}) : icon;
    const view = mountShellView(DockButton, {...inputs, gicon});
    const button = view.view.node as St.Button & T;
    return button;
}
