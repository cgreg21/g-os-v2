import {Component, input} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';
import {confirmSettingsReset} from '../services/settings-reset.ts';
import {SHORTCUTS} from '../../core/models/shortcuts.ts';
import {titleWithShortcut} from '../services/shortcuts.ts';
import {chooseIgnoredApps, ignoredApps} from '../services/window-memory.ts';

/** The system page: the shortcut sheet, windows, notifications and reset. */
@Component({selector: 'g-os-system-page', templateUrl: './system-page.gtpl'})
export class SystemPage {
    readonly m = input.required<PrefsModel>();

    /** The name of a feature, with its shortcut. */
    titled(setting: string): string {
        return titleWithShortcut(SHORTCUTS[setting]!.name, this.m().s[setting]);
    }

    ignored(): string {
        return ignoredApps(this.m());
    }

    chooseIgnored(): void {
        chooseIgnoredApps(this.m());
    }

    confirmReset(): void {
        confirmSettingsReset(this.m());
    }
}
