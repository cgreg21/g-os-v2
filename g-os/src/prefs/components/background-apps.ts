import Gdk from 'gi://Gdk?version=4.0';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {setBackgroundAppIconOverride, symbolicIconNames} from '../../panel/models/background-app-icon-settings.ts';
import {AUTOMATIC_ICON, FALLBACK_ICON, stringList} from '../services/host.ts';
import type {PrefsModel} from '../models/model.ts';

interface BackgroundApp {
    id: string;
    name: string;
    override: string;
    names: string[];
    model: Gtk.StringList;
    selected: number;
}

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

    apps(): BackgroundApp[] {
        this.themeChanges.get();
        const detected = this.m().s['background-apps-detected'] as Record<string, string>;
        const overrides = this.m().s['background-app-icon-overrides'] as Record<string, string>;
        const themeNames = this.theme.get_icon_names();
        return Object.entries(detected).sort(([first], [second]) => first.localeCompare(second)).map(([id, name]) => {
            const override = overrides[id] || '';
            const names = [AUTOMATIC_ICON, ...symbolicIconNames(themeNames, override)];
            return {id, name: name || id, override, names, model: stringList(names), selected: override ? names.indexOf(override) : 0};
        });
    }

    pick(app: BackgroundApp, index: number): void {
        const name = app.names[index];
        if (name && this.writable())
            setBackgroundAppIconOverride(GLib, this.m().settings, app.id, name === AUTOMATIC_ICON ? null : name);
    }

    reset(id: string): void {
        if (this.writable())
            setBackgroundAppIconOverride(GLib, this.m().settings, id, null);
    }
}
