import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The "detailed settings" switch at the top of every page (they all share `m.details`). */
@Component({selector: 'g-os-details-toggle', templateUrl: './details-toggle.gtpl'})
export class DetailsToggle {
    readonly m = input.required<PrefsModel>();
}
