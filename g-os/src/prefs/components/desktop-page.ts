import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The desktop page: which icons are shown, their size, alignment and labels. */
@Component({selector: 'g-os-desktop-page', templateUrl: './desktop-page.gtpl'})
export class DesktopPage {
    readonly m = input.required<PrefsModel>();
}
