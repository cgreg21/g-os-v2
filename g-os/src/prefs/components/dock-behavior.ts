import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The Dock, « Comportement »: when it hides, and what hovering, clicking and launching do. */
@Component({selector: 'g-os-dock-behavior', templateUrl: './dock-behavior.gtpl'})
export class DockBehavior {
    readonly m = input.required<PrefsModel>();
}
