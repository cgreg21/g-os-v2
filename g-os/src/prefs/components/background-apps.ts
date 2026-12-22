import GLib from 'gi://GLib';
import {Component, input} from 'gnome-extension-framework/runtime';
import {setBackgroundAppIconOverride} from '../../panel/models/background-app-icon-settings.ts';
import {AUTOMATIC_ICON, FALLBACK_ICON} from '../services/host.ts';
import {backgroundAppRows, type BackgroundAppRow} from '../services/background-app-rows.ts';
import {ThemeIcons} from '../services/theme-icons.ts';
import type {PrefsModel} from '../models/model.ts';

/** One row per application running in the background (as GNOME reports it), to choose its top bar icon. */
@Component({selector: 'g-os-background-apps', templateUrl: './background-apps.gtpl'})
export class BackgroundApps {
    readonly m = input.required<PrefsModel>();
    readonly fallback = FALLBACK_ICON;
    readonly automatic = AUTOMATIC_ICON;
    private readonly theme = new ThemeIcons();

    onDestroy(): void {
        this.theme.destroy();
    }

    writable(): boolean {
        return this.m().writable('background-app-icon-overrides');
    }

    apps(): BackgroundAppRow[] {
        return backgroundAppRows(this.m().s['background-apps-detected'] as Record<string, string>,
            this.m().s['background-app-icon-overrides'] as Record<string, string>, this.theme.names());
    }

    pick(id: string, name: string): void {
        if (this.writable())
            setBackgroundAppIconOverride(GLib, this.m().settings, id, name === AUTOMATIC_ICON ? null : name);
    }

    reset(id: string): void {
        if (this.writable())
            setBackgroundAppIconOverride(GLib, this.m().settings, id, null);
    }
}
