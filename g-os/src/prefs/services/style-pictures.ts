import GdkPixbuf from 'gi://GdkPixbuf';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import { bindGSettingsValue, effect, signal, type ReadonlySignal, type ResourceScope, type Signal, readPicture } from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';

/** The wallpapers of the light and the dark styles: GNOME keeps both, and shows the one of the style in use. */
export type StylePicture = 'picture-uri' | 'picture-uri-dark';

interface Picture {
    readonly uri: Signal<string>;
    /** A small copy, read in the background; null until then, and for a picture that cannot be read. */
    readonly preview: Signal<Gdk.Texture | null>;
}

const PREVIEW = {width: 96, height: 54};
const opened = new WeakMap<PrefsModel, Record<StylePicture, Picture>>();

/** The name of a picture in a row; `none` without any. */
export const pictureTitle = (uri: string, none: string): string => uri ? Gio.File.new_for_uri(uri).get_basename() ?? uri : none;

async function readPreview(uri: string, cancellable: Gio.Cancellable): Promise<Gdk.Texture> {
    return Gdk.Texture.new_for_pixbuf(await readPicture<GdkPixbuf.Pixbuf>(GdkPixbuf, Gio.File.new_for_uri(uri), PREVIEW.width, PREVIEW.height, cancellable));
}

function open(m: PrefsModel, settings: Gio.Settings, key: StylePicture): Picture {
    const uri = bindGSettingsValue(settings as any, key,
        name => settings.get_string(name), (name, value) => settings.set_string(name, value as string), m.scope) as Signal<string>;
    return {uri, preview: previewOf(uri, m.scope)};
}

/** A small copy of the picture at an address, followed until the scope ends. */
export function previewOf(uri: ReadonlySignal<string>, scope: ResourceScope): Signal<Gdk.Texture | null> {
    const preview = signal<Gdk.Texture | null>(null);
    let reading: Gio.Cancellable | null = null;
    scope.add(effect(() => {
        reading?.cancel();
        const cancellable = reading = new Gio.Cancellable();
        if (!uri.get()) return preview.set(null);
        readPreview(uri.get(), cancellable).catch(() => null).then(texture => {
            if (!cancellable.is_cancelled()) preview.set(texture);
        });
    }));
    scope.add(() => reading?.cancel());
    return preview;
}

function pictures(m: PrefsModel): Record<StylePicture, Picture> {
    let values = opened.get(m);
    if (!values) {
        const settings = new Gio.Settings({schema_id: 'org.gnome.desktop.background'});
        values = {'picture-uri': open(m, settings, 'picture-uri'), 'picture-uri-dark': open(m, settings, 'picture-uri-dark')};
        opened.set(m, values);
    }
    return values;
}

export const stylePicture = (m: PrefsModel, key: StylePicture): Gio.File => Gio.File.new_for_uri(pictures(m)[key].uri.get());

export const stylePreview = (m: PrefsModel, key: StylePicture): Gdk.Texture | null => pictures(m)[key].preview.get();

export function chooseStylePicture(m: PrefsModel, key: StylePicture): void {
    choosePicture(m, stylePicture(m, key).get_parent(), uri => pictures(m)[key].uri.set(uri));
}

/** Asks for a picture, from a folder; `chosen` receives its address. */
export function choosePicture(m: PrefsModel, folder: Gio.File | null, chosen: (uri: string) => void): void {
    const filter = new Gtk.FileFilter({name: 'Images'});
    filter.add_mime_type('image/*');
    const dialog = new Gtk.FileDialog({title: 'Choisir un fond d’écran', default_filter: filter});
    if (folder?.query_exists(null)) dialog.initial_folder = folder;
    dialog.open(m.window, null, (source: any, result) => {
        try {
            chosen(source.open_finish(result).get_uri());
        } catch {
            // Closing the chooser leaves the picture unchanged.
        }
    });
}

/** Where to look for a picture: next to the one in use, or in the folder of the pictures. */
export function picturesFolder(uri: string): Gio.File | null {
    const pictures = GLib.get_user_special_dir(GLib.UserDirectory.DIRECTORY_PICTURES);
    return uri ? Gio.File.new_for_uri(uri).get_parent() : pictures ? Gio.File.new_for_path(pictures) : null;
}
