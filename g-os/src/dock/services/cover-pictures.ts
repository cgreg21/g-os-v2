import type Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import {gioCall} from 'gnome-extension-framework/runtime';

/** The width a reflection is made with, in pixels: it is blurred a little once enlarged, as on a polished ground. */
const REFLECTION_WIDTH = 160;
/** How much of the picture shows in its reflection at the most. */
const REFLECTION_STRENGTH = 0.38;

export interface CoverPicture {
    readonly width: number;
    readonly height: number;
    readonly content: Clutter.Content;
    readonly reflection: Clutter.Content | null;
}

function contentOf(width: number, height: number, rowstride: number, alpha: boolean, pixels: GLib.Bytes): Clutter.Content {
    const content = St.ImageContent.new_with_preferred_size(width, height) as St.ImageContent;
    content.set_bytes(global.stage.context.get_backend().get_cogl_context(), pixels,
        alpha ? Cogl.PixelFormat.RGBA_8888 : Cogl.PixelFormat.RGB_888, width, height, rowstride);
    return content;
}

/** The foot of a picture upside down, that fades out: `part` of its height. */
function reflect(picture: GdkPixbuf.Pixbuf, part: number): Clutter.Content | null {
    const width = Math.min(REFLECTION_WIDTH, picture.width);
    const small = picture.scale_simple(width, Math.max(1, Math.round(picture.height * width / picture.width)), GdkPixbuf.InterpType.BILINEAR);
    const height = Math.max(1, Math.round((small?.height ?? 0) * part));
    const foot = small?.new_subpixbuf(0, small.height - height, width, height).flip(false)?.add_alpha(false, 0, 0, 0);
    if (!foot)
        return null;
    const pixels = Uint8Array.from(foot.get_pixels());
    for (let y = 0; y < height; y++) {
        const strength = REFLECTION_STRENGTH * (1 - y / height) ** 2;
        for (let at = y * foot.rowstride + 3, end = at + width * 4; at < end; at += 4)
            pixels[at] = pixels[at]! * strength;
    }
    return contentOf(width, height, foot.rowstride, true, new GLib.Bytes(pixels));
}

/** Reads a picture in a thread; its reflection shows `part` of its height, 0 for none. */
export async function readCover(path: string, part: number, cancellable: Gio.Cancellable): Promise<CoverPicture> {
    const stream = await gioCall<Gio.FileInputStream>(
        done => Gio.File.new_for_path(path).read_async(GLib.PRIORITY_DEFAULT_IDLE, cancellable, done),
        (source, result) => source.read_finish(result));
    const picture = await gioCall<GdkPixbuf.Pixbuf>(done => GdkPixbuf.Pixbuf.new_from_stream_async(stream, cancellable, done),
        (_source, result) => GdkPixbuf.Pixbuf.new_from_stream_finish(result));
    return {width: picture.width, height: picture.height,
        content: contentOf(picture.width, picture.height, picture.rowstride, picture.has_alpha, picture.read_pixel_bytes()),
        reflection: part > 0 ? reflect(picture, part) : null};
}
