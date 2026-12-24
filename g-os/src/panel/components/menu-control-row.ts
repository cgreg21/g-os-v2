import {Component, input} from 'gnome-extension-framework/runtime';

/** The content of a control row: an icon, a native control such as a slider, then its value. */
@Component({selector: 'g-os-menu-control-row', templateUrl: './menu-control-row.gtpl'})
export class MenuControlRow {
    readonly iconName = input('');
    /** The native control (a Shell Slider), embedded as it is. */
    readonly control = input<unknown>(null);
    readonly value = input('');
}
