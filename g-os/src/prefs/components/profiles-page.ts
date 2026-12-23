import {Component, input} from 'gnome-extension-framework/runtime';
import type {Profile} from '../../core/models/profile.ts';
import type {PrefsModel} from '../models/model.ts';
import {applyProfile, exportCurrent, importProfile, profileActions, saveProfile} from '../services/profiles.ts';
import {provideRowActions} from '../services/row-menu.ts';

/** The profiles page: the saved configurations, and their files. */
@Component({selector: 'g-os-profiles-page', templateUrl: './profiles-page.gtpl'})
export class ProfilesPage {
    readonly m = input.required<PrefsModel>();

    state(profile: Profile): string {
        return this.m().profiles.isActive(profile) ? 'Configuration actuelle' : '';
    }

    /** The key of the "⋯" menu of a row. The profile is read when the menu opens: it may have changed since. */
    rowKey({id}: Profile): string {
        return provideRowActions(`profile-${id}`, () => {
            const profile = this.m().profiles.all().find(value => value.id === id);
            return profile ? profileActions(this.m(), profile) : [];
        });
    }

    save(): void {
        saveProfile(this.m());
    }

    apply(profile: Profile): void {
        applyProfile(this.m(), profile);
    }

    exportCurrent(): void {
        exportCurrent(this.m());
    }

    importProfile(): void {
        importProfile(this.m());
    }
}
