import type Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import type GLib from 'gi://GLib';
import St from 'gi://St';
import { gioCall } from 'gnome-extension-framework/runtime';
import { thumbnailSize } from '../models/clipboard-history.ts';

/** Stays sharp on a screen at 200 %. */
const DENSITY = 2;

/** A small copy of an image, for the list. The image is decoded in a thread: a large one does not hold up the Shell. */
export async function createThumbnail(bytes: GLib.Bytes, size: { width: number; height: number },
  cancellable: Gio.Cancellable): Promise<Clutter.Content> {
  const { width, height } = thumbnailSize(size.width, size.height);
  const pixbuf = await gioCall<GdkPixbuf.Pixbuf>((done) => GdkPixbuf.Pixbuf.new_from_stream_at_scale_async(
    Gio.MemoryInputStream.new_from_bytes(bytes), width * DENSITY, height * DENSITY, false, cancellable, done),
  (_source, result) => GdkPixbuf.Pixbuf.new_from_stream_finish(result));
  const content = St.ImageContent.new_with_preferred_size(width, height) as St.ImageContent;
  content.set_bytes(global.stage.context.get_backend().get_cogl_context(), pixbuf.read_pixel_bytes(),
    pixbuf.has_alpha ? Cogl.PixelFormat.RGBA_8888 : Cogl.PixelFormat.RGB_888, pixbuf.width, pixbuf.height, pixbuf.rowstride);
  return content;
}
