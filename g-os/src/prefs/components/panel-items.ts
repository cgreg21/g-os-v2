import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The top bar, « Éléments »: which buttons and indicators it shows. */
@Component({selector: 'g-os-panel-items', templateUrl: './panel-items.gtpl'})
export class PanelItems {
    readonly m = input.required<PrefsModel>();
}
