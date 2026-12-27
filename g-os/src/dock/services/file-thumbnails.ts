import Gio from 'gi://Gio';
import type GdkPixbuf from 'gi://GdkPixbuf';
import GLib from 'gi://GLib';
import GnomeDesktop from 'gi://GnomeDesktop?version=4.0';
import St from 'gi://St';
import {gioCall} from 'gnome-extension-framework/runtime';

/** Thumbnails made at the same time: each is a process of its own. */
const WORKERS = 2;
const {DesktopThumbnailSize} = GnomeDesktop;
/** The kinds of thumbnails, with the side of their pictures in pixels. */
const SIZES = [[256, DesktopThumbnailSize.LARGE], [512, DesktopThumbnailSize.XLARGE], [Infinity, DesktopThumbnailSize.XXLARGE]] as const;
const ATTRIBUTES = 'standard::content-type,time::modified';

/**
 * Shows files by their thumbnails: the ones that Files has, and those that GNOME makes for the others and keeps for
 * Files too. An icon stays as it is until its thumbnail is there, or when there is none.
 */
export class FileThumbnails {
    private readonly factories = new Map<GnomeDesktop.DesktopThumbnailSize, GnomeDesktop.DesktopThumbnailFactory>();
    private readonly waiting: (() => Promise<void>)[] = [];
    private working = 0;

    /** Shows the thumbnail of `uri` in `icon`, of `size` pixels. Given up when the icon goes away. */
    show(icon: St.Icon, uri: string, size: number): void {
        this.load(icon, uri, size, async path => {
            icon.gicon = new Gio.FileIcon({file: Gio.File.new_for_path(path)});
        });
    }

    /** Gives the path of the thumbnail of `uri`, to show in `actor` with `size` pixels. Given up when the actor goes away. */
    load(actor: St.Widget, uri: string, size: number, ready: (path: string, cancellable: Gio.Cancellable) => Promise<void>): void {
        const file = Gio.File.new_for_uri(uri);
        // One of a remote folder would have to be downloaded.
        if (!uri || !file.is_native())
            return;
        const cancellable = new Gio.Cancellable();
        actor.connect('destroy', () => cancellable.cancel());
        this.waiting.push(async () => {
            if (cancellable.is_cancelled())
                return;
            const path = await this.find(file, size * St.ThemeContext.get_for_stage(global.stage).scale_factor * this.density(actor), cancellable);
            if (path && !cancellable.is_cancelled())
                await ready(path, cancellable);
        });
        this.work();
    }

    /** Forgets the thumbnails still to come. */
    clear(): void {
        this.waiting.length = 0;
    }

    private density(actor: St.Widget): number {
        return actor.get_stage() ? actor.get_resource_scale() : 1;
    }

    private work(): void {
        while (this.working < WORKERS && this.waiting.length > 0) {
            const job = this.waiting.shift()!;
            this.working++;
            // A file that cannot be read keeps its icon.
            job().catch(() => {}).finally(() => {
                this.working--;
                this.work();
            });
        }
    }

    private async find(file: Gio.File, size: number, cancellable: Gio.Cancellable): Promise<string | null> {
        const info = await gioCall<Gio.FileInfo>(
            done => file.query_info_async(ATTRIBUTES, Gio.FileQueryInfoFlags.NONE, GLib.PRIORITY_DEFAULT_IDLE, cancellable, done),
            (_source, result) => file.query_info_finish(result));
        const uri = file.get_uri();
        const type = info.get_content_type();
        const modified = info.get_attribute_uint64('time::modified');
        const factory = this.factory(size);
        const known = factory.lookup(uri, modified);
        if (known || !type || !factory.can_thumbnail(uri, type, modified))
            return known;
        let picture: GdkPixbuf.Pixbuf;
        try {
            picture = await gioCall<GdkPixbuf.Pixbuf>(done => factory.generate_thumbnail_async(uri, type, cancellable, done),
                (_source, result) => factory.generate_thumbnail_finish(result)!);
        } catch (error) {
            // Written down, so that a broken file is not tried again each time.
            if (!cancellable.is_cancelled())
                await gioCall(done => factory.create_failed_thumbnail_async(uri, modified, cancellable, done),
                    (_source, result) => factory.create_failed_thumbnail_finish(result));
            throw error;
        }
        await gioCall(done => factory.save_thumbnail_async(picture, uri, modified, cancellable, done),
            (_source, result) => factory.save_thumbnail_finish(result));
        return factory.lookup(uri, modified);
    }

    private factory(size: number): GnomeDesktop.DesktopThumbnailFactory {
        const [, kind] = SIZES.find(([side]) => size <= side)!;
        let factory = this.factories.get(kind);
        if (!factory)
            this.factories.set(kind, factory = GnomeDesktop.DesktopThumbnailFactory.new(kind));
        return factory;
    }
}
