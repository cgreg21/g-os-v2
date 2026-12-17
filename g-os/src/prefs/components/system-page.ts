import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';
import {confirmSettingsReset} from '../services/settings-reset.ts';


/** The system page: window buttons and blur, Cover Flow, search shortcut and reset. */
@Component({selector: 'g-os-system-page', templateUrl: './system-page.gtpl'})
export class SystemPage {
    readonly m = input.required<PrefsModel>();

    confirmReset(): void {
        confirmSettingsReset(this.m());
    }
}
