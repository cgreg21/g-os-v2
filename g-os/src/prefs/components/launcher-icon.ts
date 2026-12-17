import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {Component, computed, input, signal, type ComputedSignal} from 'gnome-extension-framework/runtime';
import {LOGO, stringList} from '../services/host.ts';
import type {PrefsModel} from '../models/model.ts';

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
            const name = this.name();
            return [LOGO, ...[...new Set([...this.theme.get_icon_names(), name])].filter(icon => icon !== LOGO)
                .sort((first, second) => first.localeCompare(second))];
        });
        this.names = computed(() => stringList(this.icons.get()));
    }

    onDestroy(): void {
        this.request?.cancel();
        this.theme.disconnect(this.themeSignal);
    }

    nameKey(): string {
        return `${this.target()}-launcher-icon-name`;
    }

    fileKey(): string {
        return `${this.target()}-launcher-icon-file`;
    }

    name(): string {
        return this.m().s[this.nameKey()] || LOGO;
    }

    file(): string {
        return this.m().s[this.fileKey()] || '';
    }

    writable(): boolean {
        return this.m().writable(this.nameKey()) && this.m().writable(this.fileKey());
    }

    selectedIndex(): number {
        return this.icons.get().indexOf(this.name());
    }

    /** The chosen image, the GNOME logo shipped with g-os, or a theme icon. */
    preview(): Gio.Icon {
        const file = this.file() || (this.name() === LOGO ? `${this.m().path}/icons/${LOGO}.svg` : '');
        return file ? new Gio.FileIcon({file: Gio.File.new_for_path(file)}) : new Gio.ThemedIcon({name: this.name()});
    }

    pick(index: number): void {
        const name = this.icons.get()[index];
        if (!name || !this.writable() || name === this.name() && !this.file())
            return;
        this.m().s[this.nameKey()] = name;
        this.m().s[this.fileKey()] = '';
    }

    browse(): void {
        if (!this.m().writable(this.fileKey()))
            return;
        this.request?.cancel();
        this.request = new Gio.Cancellable();
        const filter = new Gtk.FileFilter({name: 'Images'});
        filter.add_mime_type('image/*');
        new Gtk.FileDialog({title: this.title(), default_filter: filter}).open(this.m().window, this.request, (dialog: any, result) => {
            try {
                const file = dialog.open_finish(result).get_path();
                if (file && this.m().writable(this.fileKey()))
                    this.m().s[this.fileKey()] = file;
            } catch {}
        });
    }

    reset(): void {
        this.m().s[this.fileKey()] = '';
        this.m().s[this.nameKey()] = LOGO;
    }
}
