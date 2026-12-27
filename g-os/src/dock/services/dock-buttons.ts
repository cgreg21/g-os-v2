import Gio from 'gi://Gio';
import type St from 'gi://St';
import {gioIcon, mountShellView} from 'gnome-extension-framework/ui';
import type {InputProps} from 'gnome-extension-framework/runtime';
import {emptyStyles} from '../../common/services/style-looks.ts';
import {DockButton} from '../components/dock-button.ts';

/** Creates a Dock button (destroying it destroys the component); `icon` is a themed icon name or a GIcon. */
export function createDockButton<T = Record<string, any>>({icon, ...inputs}: InputProps<Omit<Pick<DockButton, 'name' | 'styleClass' |
    'fallbackGicon' | 'iconSize' | 'padding'>, never>> & {icon: string | Gio.Icon}): St.Button & T {
    const gicon = gioIcon(icon);
    const view = mountShellView(DockButton, {...inputs, gicon});
    const button = view.view.node as St.Button & T;
    emptyStyles(button);
    return button;
}
