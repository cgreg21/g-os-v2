import type Gio from 'gi://Gio';
import type St from 'gi://St';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import type {InputProps} from 'gnome-extension-framework/runtime';
import {gioIcon, mountShellView} from 'gnome-extension-framework/ui';

/** A line of a Dock folder opened as a list. The one of a folder has the place of its own lines under it. */
@Component({selector: 'g-os-dock-list-row', templateUrl: './dock-list-row.gtpl'})
export class DockListRow {
    readonly name = input('');
    /** Without one, the line is a message. */
    readonly icon = input<Gio.Icon | string | null>(null);
    readonly iconSize = input(24);
    readonly textSize = input(13);
    readonly date = input('');
    readonly size = input('');
    readonly running = input(false);
    readonly folder = input(false);
    /** There are folders in the list: every line leaves the place of their arrow. */
    readonly folders = input(false);
    readonly open = input<(() => void) | null>(null);
    readonly opened = signal(false);

    active(): boolean {
        return this.open() !== null;
    }

    arrow(): string {
        return this.opened.get() ? 'pan-down-symbolic' : 'pan-end-symbolic';
    }

    gicon(): Gio.Icon {
        return gioIcon(this.icon() ?? 'text-x-generic');
    }

    textStyle(): string {
        return `font-size: ${this.textSize()}px;`;
    }
}

/** Mounts a line; destroying `row` destroys the component. */
export function createDockListRow(inputs: Partial<InputProps<Omit<DockListRow, 'opened'>>>) {
    const view = mountShellView(DockListRow, inputs as Record<string, unknown>);
    return {row: view.view.node as St.BoxLayout, opened: view.instance.opened,
        ...view.refs<{button: St.Button; picture: St.Widget; icon: St.Icon; dot: St.Widget; children: St.Bin}>()};
}
