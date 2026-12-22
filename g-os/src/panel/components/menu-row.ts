import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import type {InputProps} from 'gnome-extension-framework/runtime';

/**
 * The content of every menu row: an icon, a label with an optional detail line, then a state at the end. The
 * popup-menu item that holds it stays a native Shell item (activation, ornament, keyboard).
 */
@Component({selector: 'g-os-menu-row', templateUrl: './menu-row.gtpl'})
export class MenuRow {
    readonly iconName = input('');
    readonly label = input('');
    /** Second line under the label; `null` for none. */
    readonly detail = input<string | null>(null);
    /** Short state or value at the end of the row; `null` for none. */
    readonly trailing = input<string | null>(null);
    readonly trailingClass = input('device-subtitle');
}

/** Fills a popup-menu item with a row; returns its parts, to update in place, and the row actor. */
export function fillMenuRow(item: St.Widget, inputs: InputProps<Pick<MenuRow, 'iconName' | 'label' | 'detail' | 'trailing' | 'trailingClass'>>) {
    const view = mountShellView(MenuRow, inputs as Record<string, unknown>);
    item.add_child(view.view.node);
    const {icon = null, label = null, detail = null, trailing = null} = view.refs<{icon?: St.Icon; label?: St.Label; detail?: St.Label; trailing?: St.Label}>();
    return {icon, label, detail, trailing, node: view.view.node};
}
