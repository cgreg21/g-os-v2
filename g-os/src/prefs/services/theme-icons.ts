import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {signal} from 'gnome-extension-framework/runtime';

/** The icon names of the current theme, as a reactive value, until `destroy()`. */
export class ThemeIcons {
    private readonly revision = signal(0);
    private readonly theme = Gtk.IconTheme.get_for_display(Gdk.Display.get_default()!);
    private readonly changed = this.theme.connect('changed', () => this.revision.set(this.revision.get() + 1));

    names(): string[] {
        this.revision.get();
        return this.theme.get_icon_names();
    }

    destroy(): void {
        this.theme.disconnect(this.changed);
    }
}

/** The colour icons among `themeNames`, sorted, with the current icon even when it is symbolic. */
export function colorIconNames(themeNames: readonly string[], current: string): string[] {
    return sortedIconNames(themeNames.filter(name => !name.endsWith('-symbolic')), current);
}

export function sortedIconNames(themeNames: readonly string[], current: string): string[] {
    return [...new Set([...themeNames, current])].filter(Boolean).sort((first, second) => first.localeCompare(second));
}

/** Asks for an image file. The request can be cancelled by the caller; nothing happens when the user cancels. */
export function chooseImage(parent: Gtk.Window, title: string, request: Gio.Cancellable | null, chosen: (file: Gio.File) => void): void {
    const filter = new Gtk.FileFilter({name: 'Images'});
    filter.add_mime_type('image/*');
    new Gtk.FileDialog({title, default_filter: filter}).open(parent, request, (dialog: any, result) => {
        let file: Gio.File;
        try {
            file = dialog.open_finish(result);
        } catch {
            return;
        }
        chosen(file);
    });
}
