import type St from 'gi://St';
import {Component, input} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';
import type {InputProps} from 'gnome-extension-framework/runtime';

/** The content of a control row: an icon, a native control such as a slider, then its value. */
@Component({selector: 'g-os-menu-control-row', templateUrl: './menu-control-row.gtpl'})
export class MenuControlRow {
    readonly iconName = input('');
    /** The native control (a Shell Slider), embedded as it is. */
    readonly control = input<unknown>(null);
    readonly value = input('');
    readonly parts: {icon: St.Icon | null; value: St.Label | null} = {icon: null, value: null};

    readonly refs = {
        icon: (icon: St.Icon) => { this.parts.icon = icon; },
        value: (label: St.Label) => { this.parts.value = label; },
    };
}

/** Fills a popup-menu item with a control row; returns the icon and the value label, to update in place. */
export function fillMenuControlRow(item: St.Widget, inputs: InputProps<Pick<MenuControlRow, 'iconName' | 'control' | 'value'>>) {
    const view = mountShellView(MenuControlRow, inputs as Record<string, unknown>);
    item.add_child(view.view.node);
    return view.instance.parts as {icon: St.Icon; value: St.Label};
}
