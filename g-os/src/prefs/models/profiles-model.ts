import type Gio from 'gi://Gio';
import {signal} from 'gnome-extension-framework/runtime';
import {sameSettings, type Profile, type ProfileContent} from '../../core/models/profile.ts';
import {applySettings, currentSettings, type ProfileStore} from '../../core/services/profile-store.ts';

/** What the profiles page reads: the saved profiles, and which one is the current configuration. */
export class ProfilesModel {
    private readonly profiles = signal<Profile[]>([]);
    private readonly current = signal<ProfileContent['settings']>({});

    constructor(readonly store: ProfileStore, private readonly settings: Gio.Settings) {
        this.reload();
        this.settingsChanged();
    }

    reload(): void {
        this.profiles.set(this.store.list());
    }

    settingsChanged(): void {
        this.current.set(currentSettings(this.settings));
    }

    all(): Profile[] {
        return this.profiles.get();
    }

    isActive(profile: Profile): boolean {
        return sameSettings(profile.settings, this.current.get());
    }

    /** The configuration as it is now, under a name. */
    snapshot(name: string): ProfileContent {
        return {name, settings: currentSettings(this.settings)};
    }

    /** Applies a profile; returns how many of its values were left out. */
    apply(profile: ProfileContent): number {
        return applySettings(this.settings, profile.settings);
    }

    add(profile: ProfileContent): Profile {
        const added = this.store.add(profile);
        this.reload();
        return added;
    }

    write(profile: Profile): void {
        this.store.write(profile);
        this.reload();
    }

    remove(profile: Profile): void {
        this.store.remove(profile);
        this.reload();
    }
}
