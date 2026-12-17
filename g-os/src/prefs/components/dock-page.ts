import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The Dock page: appearance, visibility, applications, animations, shortcuts and locations. */
@Component({selector: 'g-os-dock-page', templateUrl: './dock-page.gtpl'})
export class DockPage {
    readonly m = input.required<PrefsModel>();

    /** The Dock slides away in one of these modes. */
    sliding(): boolean {
        const {s} = this.m();
        return s['dock-autohide'] || s['dock-hide-when-covered'] || s['dock-maximize-slide'];
    }
}
