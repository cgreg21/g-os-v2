import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import type {PrefsModel} from '../models/model.ts';

const KEY = 'wallpaper-folder';

/** The path of the folder of wallpapers, short; a sentence without one. */
export function wallpaperFolderName(uri: string): string {
    if (!uri) return 'Aucun dossier choisi';
    const file = Gio.File.new_for_uri(uri);
    return (file.get_path() ?? uri).replace(GLib.get_home_dir(), '~');
}

export function chooseWallpaperFolder(m: PrefsModel): void {
    const dialog = new Gtk.FileDialog({title: 'Choisir le dossier des fonds d’écran'});
    const pictures = GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_PICTURES);
    const current = m.s[KEY] as string;
    if (current || pictures) dialog.initial_folder = current ? Gio.File.new_for_uri(current) : Gio.File.new_for_path(pictures!);
    dialog.select_folder(m.window, null, (source: any, result) => {
        try {
            m.s[KEY] = source.select_folder_finish(result).get_uri();
        } catch {
            // Closing the chooser leaves the folder unchanged.
        }
    });
}

/** Forgets when the wallpaper last changed: the extension then shows another picture. */
export function nextWallpaper(m: PrefsModel): void {
    m.s['wallpaper-period'] = '';
}
