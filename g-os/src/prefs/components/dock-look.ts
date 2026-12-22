import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The Dock, « Apparence »: place, size, spacing, background, border, blur and shadows. */
@Component({selector: 'g-os-dock-look', templateUrl: './dock-look.gtpl'})
export class DockLook {
    readonly m = input.required<PrefsModel>();
}
