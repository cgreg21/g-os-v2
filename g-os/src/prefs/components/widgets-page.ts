import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The widgets page: the widget manager for the desktop and the Dock, and the desktop widget blur. */
@Component({selector: 'g-os-widgets-page', templateUrl: './widgets-page.gtpl'})
export class WidgetsPage {
    readonly m = input.required<PrefsModel>();
    readonly managerNote = 'Ajouter, configurer, redimensionner ou retirer des widgets sans modifier les autres instances.';
}
