import type Gio from 'gi://Gio';
import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import type {InputProps} from 'gnome-extension-framework/runtime';
import {gioIcon, mountShellView} from 'gnome-extension-framework/ui';

/** A row of the pile of a Dock folder: a name on the background of a menu, its icon, and the dot of a running application. */
@Component({selector: 'g-os-dock-pile-row', templateUrl: './dock-pile-row.gtpl'})
export class DockPileRow {
    readonly name = input('');
    /** Without one, the row is a message: its name stays in line with the others. */
    readonly icon = input<Gio.Icon | string | null>(null);
    readonly iconSize = input(48);
    readonly textSize = input(12);
    readonly height = input(48);
    readonly gap = input(0);
    readonly dotSpace = input(0);
    readonly nameRoom = input(200);
    readonly textShadow = input(false);
    readonly running = input(false);
    readonly open = input<(() => void) | null>(null);

    active(): boolean {
        return this.open() !== null;
    }

    gicon(): Gio.Icon {
        return gioIcon(this.icon() ?? 'text-x-generic');
    }

    textClass(): string {
        return this.textShadow() ? 'g-os-dock-pile-name g-os-widget-text-shadow' : 'g-os-dock-pile-name';
    }

    textStyle(): string {
        return `font-size: ${this.textSize()}px; max-width: ${this.nameRoom()}px;`;
    }
}

/** Mounts a row; returns its button and its parts (destroying the button destroys the component). */
export function createDockPileRow(inputs: InputProps<DockPileRow>) {
    const view = mountShellView(DockPileRow, inputs as Record<string, unknown>);
    return {button: view.view.node as St.Button, ...view.refs<{surface: St.Bin; picture: St.Widget; icon: St.Icon; dot: St.Widget}>()};
}
