import GdkPixbuf from 'gi://GdkPixbuf';
import type Gio from 'gi://Gio';
import { gioCall } from 'gnome-extension-framework/runtime';

/** Reads a small copy of a picture, in the background, that fits in this size. */
export async function readPicture(file: Gio.File, width: number, height: number, cancellable: Gio.Cancellable): Promise<GdkPixbuf.Pixbuf> {
  const stream = await gioCall<Gio.FileInputStream>((done) => file.read_async(0, cancellable, done), (source, result) => source.read_finish(result));
  return gioCall<GdkPixbuf.Pixbuf>((done) => GdkPixbuf.Pixbuf.new_from_stream_at_scale_async(stream, width, height, true, cancellable, done),
    (_source, result) => GdkPixbuf.Pixbuf.new_from_stream_finish(result)!);
}
