import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {Component, computed, input, signal, type ComputedSignal} from 'gnome-extension-framework/runtime';
import {LOGO, stringList} from '../services/host.ts';
import type {PrefsModel} from '../models/model.ts';
import {browseLauncherImage, chooseLauncherIcon, launcherFileKey, launcherGridIconNames, launcherIconNames, launcherNameKey, launcherPreview, launcherWritable, resetLauncherIcon} from '../services/launcher-icon.ts';

/** The icon of the Applications launcher (top bar or Dock): a theme icon or an image file. */
@Component({selector: 'g-os-launcher-icon', templateUrl: './launcher-icon.gtpl'})
export class LauncherIcon {
    readonly m = input.required<PrefsModel>();
    readonly target = input.required<'panel' | 'dock'>();
    readonly title = input.required<string>();
    private readonly themeChanges = signal(0);
    private request: Gio.Cancellable | null = null;
    private readonly theme = Gtk.IconTheme.get_for_display(Gdk.Display.get_default()!);
    private readonly themeSignal = this.theme.connect('changed', () => this.themeChanges.set(this.themeChanges.get() + 1));
    private icons!: ComputedSignal<string[]>;
    names!: ComputedSignal<Gtk.StringList>;

    onInit(): void {
        /** The theme icons, the GNOME logo first; a new list only when the theme changes. */
        this.icons = computed(() => {
            this.themeChanges.get();
            const names = this.target() === 'dock' ? launcherGridIconNames : launcherIconNames;
            return names(this.theme.get_icon_names(), this.name());
        });
        this.names = computed(() => stringList(this.icons.get()));
    }

    onDestroy(): void {
        this.request?.cancel();
        this.theme.disconnect(this.themeSignal);
    }

    nameKey(): string {
        return launcherNameKey(this.target());
    }

    fileKey(): string {
        return launcherFileKey(this.target());
    }

    name(): string {
        return this.m().s[this.nameKey()] || LOGO;
    }

    file(): string {
        return this.m().s[this.fileKey()] || '';
    }

    writable(): boolean {
        return launcherWritable(this.m(), this.target());
    }

    selectedIndex(): number {
        return this.icons.get().indexOf(this.name());
    }

    /** The chosen image, the GNOME logo shipped with g-os, or a theme icon. */
    /** The chosen image, the GNOME logo shipped with g-os, or a theme icon. */
    preview(): Gio.Icon {
        return launcherPreview(this.m(), this.target());
    }

    pick(index: number): void {
        chooseLauncherIcon(this.m(), this.target(), this.icons.get()[index] ?? '');
    }

    browse(): void {
        this.request?.cancel();
        this.request = new Gio.Cancellable();
        browseLauncherImage(this.m(), this.target(), this.title(), this.request);
    }

    reset(): void {
        resetLauncherIcon(this.m(), this.target());
    }
}
