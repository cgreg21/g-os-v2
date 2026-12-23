import type Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {ResourceScope, bindGSettingsValue, effect, equalUnpackedVariants, signal, type Signal} from 'gnome-extension-framework/runtime';
import {DEPENDENCIES, extraRule} from './sensitivity.ts';
import type {ProfilesModel} from './profiles-model.ts';
import type {Target, WidgetManagerModel} from './widget-manager-model.ts';
import type {Mount} from '../services/views.ts';

/**
 * What every preferences template receives (`m`): the settings as reactive values and the sensitivity
 * rules. `m.s['dock-blur']` reads a key (and re-renders on change); assigning it
 * writes the key.
 */
export class PrefsModel {
    readonly scope = new ResourceScope();
    readonly s: Record<string, any> = {};
    /** Mounts a component (set by prefs.ts), for the dialogs. */
    mount!: Mount;
    /** The widgets: their catalog and those placed (set by window.ts, as what follows). */
    widgets!: WidgetManagerModel;
    profiles!: ProfilesModel;
    /** Shows a message at the bottom of the window, with an "Annuler" button when it can be undone. */
    notify!: (message: string, undo?: () => void) => void;
    /** Shows the widgets of a surface, on a screen, and the configuration of one of them. */
    showWidgets!: (target: Target, monitor?: string | null, instance?: string | null) => void;
    private readonly values = new Map<string, Signal<unknown>>();
    private readonly writableChanges = signal(0);

    constructor(
        readonly window: Adw.PreferencesWindow,
        readonly settings: Gio.Settings,
        /** Folder of the extension, for its icons. */
        readonly path: string,
    ) {
        for (const key of settings.settings_schema.list_keys()) {
            Object.defineProperty(this.s, key, {
                enumerable: true,
                get: () => this.value(key).get(),
                set: value => this.value(key).set(value),
            });
        }
        this.connect('writable-changed', () => this.writableChanges.set(this.writableChanges.get() + 1));
    }

    /** The reactive value of a key, created on first use. */
    value<T>(key: string): Signal<T> {
        let value = this.values.get(key);
        if (!value) {
            const type = this.settings.settings_schema.get_key(key).get_value_type().dup_string();
            value = bindGSettingsValue(this.settings as any, key,
                name => (this.settings.get_value(name) as any).recursiveUnpack(),
                (name, next) => this.settings.set_value(name, new GLib.Variant(type, next)),
                this.scope, equalUnpackedVariants);
            this.values.set(key, value);
        }
        return value as Signal<T>;
    }

    writable(key: string): boolean {
        this.writableChanges.get();
        return this.settings.is_writable(key);
    }

    /** A control is enabled when its key is writable and the features it depends on are on. */
    enabled(key: string): boolean {
        return this.writable(key) && (DEPENDENCIES.get(key) ?? []).every(required => Boolean(this.s[required]))
            && extraRule(this.s, key);
    }

    /** Binds a row property to a key (GSettings binding) and keeps the row's sensitivity up to date. */
    bindRow(key: string, row: any, property: string): void {
        this.settings.bind(key, row, property, Gio.SettingsBindFlags.DEFAULT | Gio.SettingsBindFlags.NO_SENSITIVITY);
        this.scope.add(effect(() => {
            row.sensitive = this.enabled(key);
        }));
    }

    /** Connects to the settings until the window closes. */
    connect(signalName: string, callback: () => void): void {
        const id = (this.settings as any).connect(signalName, callback);
        this.scope.add(() => this.settings.disconnect(id));
    }

    onClose(cleanup: () => void): void {
        this.scope.add(cleanup);
    }

    close(): void {
        this.scope.dispose();
    }
}
