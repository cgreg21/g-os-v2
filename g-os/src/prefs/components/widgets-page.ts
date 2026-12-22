import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The widgets page: the widget manager for the desktop and the Dock, and the blurs. */
@Component({selector: 'g-os-widgets-page', templateUrl: './widgets-page.gtpl'})
export class WidgetsPage {
    readonly m = input.required<PrefsModel>();
}
