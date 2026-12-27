import {Component, input} from 'gnome-extension-framework/runtime';
import {ICLOUD_STATE, stateText} from '../../reminders/models/icloud-state.ts';
import type {PrefsModel} from '../models/model.ts';
import {openIcloudTerminal} from '../services/reminders-cloud.ts';

/** The reminders shared with iCloud: the option, where it stands, and the button to sign in. */
@Component({selector: 'g-os-reminders-cloud', templateUrl: './reminders-cloud.gtpl'})
export class RemindersCloud {
    readonly m = input.required<PrefsModel>();

    state(): string {
        return stateText(this.m().s[ICLOUD_STATE]);
    }

    label(): string {
        return this.m().s[ICLOUD_STATE] ? 'Se reconnecter…' : 'Se connecter…';
    }

    connect(): void {
        openIcloudTerminal(this.m());
    }
}
