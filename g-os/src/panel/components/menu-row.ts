import type Gio from 'gi://Gio';
import {Component, input} from 'gnome-extension-framework/runtime';

/**
 * The content of every menu row: an icon, a label with an optional detail line, then a state at the end. The
 * popup-menu item that holds it stays a native Shell item (activation, ornament, keyboard).
 */
@Component({selector: 'g-os-menu-row', templateUrl: './menu-row.gtpl'})
export class MenuRow {
    readonly iconName = input('');
    /** An icon that has no name in the theme; it wins over the name. */
    readonly gicon = input<Gio.Icon | null>(null);
    readonly label = input('');
    /** Second line under the label; `null` for none. */
    readonly detail = input<string | null>(null);
    /** Short state or value at the end of the row; `null` for none. */
    readonly trailing = input<string | null>(null);
}
