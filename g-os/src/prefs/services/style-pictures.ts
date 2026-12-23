import Gdk from 'gi://Gdk?version=4.0';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk?version=4.0';
import {bindGSettingsValue, effect, signal, type Signal} from 'gnome-extension-framework/runtime';
import {call} from '../../common/services/gio-call.ts';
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

async function readPreview(uri: string, cancellable: Gio.Cancellable): Promise<Gdk.Texture> {
    const stream = await call<Gio.FileInputStream>(done => Gio.File.new_for_uri(uri).read_async(0, cancellable, done),
        (file, result) => file.read_finish(result));
    const pixbuf = await call<GdkPixbuf.Pixbuf>(
        done => GdkPixbuf.Pixbuf.new_from_stream_at_scale_async(stream, PREVIEW.width, PREVIEW.height, true, cancellable, done),
        (_source, result) => GdkPixbuf.Pixbuf.new_from_stream_finish(result)!);
    return Gdk.Texture.new_for_pixbuf(pixbuf);
}

function open(m: PrefsModel, settings: Gio.Settings, key: StylePicture): Picture {
    const uri = bindGSettingsValue(settings as any, key,
        name => settings.get_string(name), (name, value) => settings.set_string(name, value as string), m.scope) as Signal<string>;
    const preview = signal<Gdk.Texture | null>(null);
    let reading: Gio.Cancellable | null = null;
    m.scope.add(effect(() => {
        reading?.cancel();
        const cancellable = reading = new Gio.Cancellable();
        readPreview(uri.get(), cancellable).catch(() => null).then(texture => {
            if (!cancellable.is_cancelled()) preview.set(texture);
        });
    }));
    m.scope.add(() => reading?.cancel());
    return {uri, preview};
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
    const filter = new Gtk.FileFilter({name: 'Images'});
    filter.add_mime_type('image/*');
    const dialog = new Gtk.FileDialog({title: 'Choisir un fond d’écran', default_filter: filter});
    const folder = stylePicture(m, key).get_parent();
    if (folder?.query_exists(null)) dialog.initial_folder = folder;
    dialog.open(m.window, null, (source: any, result) => {
        try {
            pictures(m)[key].uri.set(source.open_finish(result).get_uri());
        } catch {
            // Closing the chooser leaves the picture unchanged.
        }
    });
}
