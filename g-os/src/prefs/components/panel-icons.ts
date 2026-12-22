import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The top bar, « Icônes »: collapsible items and icons of the background applications. */
@Component({selector: 'g-os-panel-icons', templateUrl: './panel-icons.gtpl'})
export class PanelIcons {
    readonly m = input.required<PrefsModel>();
}
