import Gdk from 'gi://Gdk?version=4.0';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {setBackgroundAppIconOverride} from '../../panel/models/background-app-icon-settings.ts';
import {AUTOMATIC_ICON, FALLBACK_ICON} from '../services/host.ts';
import {backgroundAppRows, type BackgroundAppRow} from '../services/background-app-rows.ts';
import type {PrefsModel} from '../models/model.ts';

/** One row per application running in the background (as GNOME reports it), to choose its top bar icon. */
@Component({selector: 'g-os-background-apps', templateUrl: './background-apps.gtpl'})
export class BackgroundApps {
    readonly m = input.required<PrefsModel>();
    readonly fallback = FALLBACK_ICON;
    private readonly themeChanges = signal(0);
    private readonly theme = Gtk.IconTheme.get_for_display(Gdk.Display.get_default()!);
    private readonly themeSignal = this.theme.connect('changed', () => this.themeChanges.set(this.themeChanges.get() + 1));

    onDestroy(): void {
        this.theme.disconnect(this.themeSignal);
    }

    writable(): boolean {
        return this.m().writable('background-app-icon-overrides');
    }

    apps(): BackgroundAppRow[] {
        this.themeChanges.get();
        return backgroundAppRows(this.m().s['background-apps-detected'] as Record<string, string>,
            this.m().s['background-app-icon-overrides'] as Record<string, string>, this.theme.get_icon_names());
    }

    pick(app: BackgroundAppRow, index: number): void {
        const name = app.names[index];
        if (name && this.writable())
            setBackgroundAppIconOverride(GLib, this.m().settings, app.id, name === AUTOMATIC_ICON ? null : name);
    }

    reset(id: string): void {
        if (this.writable())
            setBackgroundAppIconOverride(GLib, this.m().settings, id, null);
    }
}
