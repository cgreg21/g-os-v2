import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The Dock, « Contenu »: applications, shortcuts and locations. */
@Component({selector: 'g-os-dock-content', templateUrl: './dock-content.gtpl'})
export class DockContent {
    readonly m = input.required<PrefsModel>();
}
