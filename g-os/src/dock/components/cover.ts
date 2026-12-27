import type Gio from 'gi://Gio';
import type St from 'gi://St';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import type {InputProps} from 'gnome-extension-framework/runtime';
import {gioIcon, mountShellView} from 'gnome-extension-framework/ui';

/** A picture of a cover flow, on the ground of its square; the icon of its file until it is read. */
@Component({selector: 'g-os-cover', templateUrl: './cover.gtpl'})
export class Cover {
    readonly name = input('');
    readonly icon = input<Gio.Icon | string>('image-x-generic');
    /** The side of its square. */
    readonly room = input(260);
    /** The height of its reflection on the ground, under its square; 0 for none. */
    readonly mirror = input(0);
    readonly pick = input<() => void>(() => {});
    readonly loaded = signal(false);
    readonly size = signal({width: 1, height: 1});

    iconSize(): number {
        return Math.round(this.room() / 2);
    }

    gicon(): Gio.Icon {
        return gioIcon(this.icon());
    }
}

export function createCover(inputs: InputProps<Pick<Cover, 'name' | 'icon' | 'room' | 'mirror' | 'pick'>>) {
    const view = mountShellView(Cover, inputs as Record<string, unknown>);
    return {button: view.view.node as St.Button, loaded: view.instance.loaded, size: view.instance.size, ...view.refs<{picture: St.Widget; reflection: St.Widget}>()};
}
