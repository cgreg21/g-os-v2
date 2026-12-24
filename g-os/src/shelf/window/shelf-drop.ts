import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk?version=4.0';
import { gioCall } from 'gnome-extension-framework/runtime';
import type { ShelfList } from '../models/shelf-list.ts';
import { isDraggingOut } from './shelf-drag.ts';

/** Where the pictures dragged without a file are written, until the shelf starts again. */
const FOLDER = GLib.build_filenamev([GLib.get_user_cache_dir(), 'g-os', 'shelf']);

const read = <Value>(drop: Gdk.Drop, type: GObject.GType): Promise<Value> => gioCall<Value>(
  (done) => drop.read_value_async(type, GLib.PRIORITY_DEFAULT, null, done), (source, result) => source.read_value_finish(result) as Value);

/** Forgets the pictures of the last session. */
export function clearPictures(): void {
  GLib.mkdir_with_parents(FOLDER, 0o700);
  const files = Gio.File.new_for_path(FOLDER).enumerate_children('standard::name', Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
  for (const info of files) files.get_child(info).delete(null);
}

function savePicture(texture: Gdk.Texture): Gio.File {
  const now = GLib.DateTime.new_now_local()!;
  const file = Gio.File.new_for_path(FOLDER).get_child(`Image ${now.format('%Y-%m-%d %H-%M-%S')}-${now.get_microsecond()}.png`);
  texture.save_to_png(file.get_path()!);
  return file;
}

const isLocal = (file: Gio.File): boolean => !['http', 'https'].includes(file.get_uri_scheme() ?? '');
const described = (file: Gio.File) => ({ uri: file.get_uri(), name: file.get_basename() ?? file.get_uri() });

/** Adds what is dropped: its files; the picture of a page rather than its address; or its text. */
async function receive(drop: Gdk.Drop, list: ShelfList): Promise<void> {
  const formats = drop.get_formats().union_deserialize_gtypes()!;
  const files = formats.contain_gtype(Gdk.FileList.$gtype) ? (await read<Gdk.FileList>(drop, Gdk.FileList.$gtype)).get_files() : [];
  if (files.length > 0 && files.every(isLocal)) list.addFiles(files.map(described));
  else if (formats.contain_gtype(Gdk.Texture.$gtype)) list.addFiles([described(savePicture(await read<Gdk.Texture>(drop, Gdk.Texture.$gtype)))]);
  else if (files.length > 0) list.addFiles(files.map(described));
  else list.addText(await read<string>(drop, GObject.TYPE_STRING));
}

/** Lets the applications drop files, pictures and texts on a widget. */
export function acceptDrops(widget: Gtk.Widget, list: ShelfList): void {
  const target = Gtk.DropTargetAsync.new(Gdk.ContentFormats.new_for_gtype(Gdk.FileList.$gtype)
    .union(Gdk.ContentFormats.new_for_gtype(Gdk.Texture.$gtype))!.union(Gdk.ContentFormats.new_for_gtype(GObject.TYPE_STRING)), Gdk.DragAction.COPY);
  target.connect('accept', (_target, drop) => !isDraggingOut && drop.get_formats().union_deserialize_gtypes()!.match(target.formats!));
  target.connect('drag-enter', () => {
    widget.add_css_class('shelf-target');
    return Gdk.DragAction.COPY;
  });
  target.connect('drag-leave', () => widget.remove_css_class('shelf-target'));
  target.connect('drop', (_target, drop) => {
    widget.remove_css_class('shelf-target');
    // A copy: the application the thing comes from keeps it.
    receive(drop, list).then(() => drop.finish(Gdk.DragAction.COPY), (error) => {
      console.error('g-os: shelf:', error);
      drop.finish(0 as Gdk.DragAction);
    });
    return true;
  });
  widget.add_controller(target);
}
