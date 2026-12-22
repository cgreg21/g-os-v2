import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The top bar, « Apparence »: size, background, border, blur, shadows and texts. */
@Component({selector: 'g-os-panel-look', templateUrl: './panel-look.gtpl'})
export class PanelLook {
    readonly m = input.required<PrefsModel>();
}
