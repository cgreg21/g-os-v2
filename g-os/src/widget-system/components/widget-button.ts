import {Component, input} from 'gnome-extension-framework/runtime';
import {regular} from '../services/regular-icon.ts';

/** A small flat button with an icon, for the actions of a widget. */
@Component({selector: 'g-os-widget-button', templateUrl: './widget-button.gtpl'})
export class WidgetButton {
    readonly iconName = input('');
    readonly name = input('');
    readonly onClick = input<() => void>(() => {});

    regularIcon(): string {
        return regular(this.iconName());
    }
}
