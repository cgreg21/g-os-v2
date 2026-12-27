import { createTaskScheduler } from 'gnome-extension-framework/ui';
import Cogl from 'gi://Cogl';
import type Clutter from 'gi://Clutter';
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, gioCall, readPicture } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { mainColor } from '../../common/models/accents.ts';
import type { Pixels } from '../../common/models/accents.ts';
import type { WidgetApiExtensions } from '../../widget-system/models/api-extensions.ts';
import { colorUnder, STYLE, type Backdrop, type Rect, type Rgb } from '../models/backdrop.ts';

/** The size a picture is read at: a few points of the screen for each of its pixels. */
const SIZE = 480;
/** The pictures of a few workspaces are kept, so that going from one to another is immediate. */
const KEPT = 6;

interface Picture {
  readonly pixels: Pixels;
  readonly size: { readonly width: number; readonly height: number };
}

/** The managers of GNOME, one for each monitor: they know which picture is drawn, whatever chose it. */
const managers = (): any[] => (Main.layoutManager as any)._bgManagers ?? [];

/** Tells the widgets that ask for it the colour of the wallpaper under them, and when it changes. */
export class BackdropService implements Service {
  private readonly scope = new ResourceScope();
  private readonly pictures = new Map<string, Promise<Picture | null>>();
  private readonly listeners = new Set<() => void>();
  private readonly followed = new Map<any, number>();
  private readonly tasks = createTaskScheduler();
  private readonly cancellable = new Gio.Cancellable();

  constructor(private readonly extensions: WidgetApiExtensions) {}

  start(): void {
    this.extensions.provide('backdrop', {
      colorsUnder: (areas) => this.colorsUnder(areas),
      watch: (callback) => this.watch(callback),
    }, this.scope);
    // GNOME makes its managers again for the new monitors.
    this.scope.connect(Main.layoutManager, 'monitors-changed', () => this.tasks.idle('monitors', () => {
      if (this.listeners.size > 0) this.follow();
      this.notify();
    }));
  }

  stop(): void {
    this.scope.dispose();
    this.tasks.destroy();
    this.cancellable.cancel();
    this.listeners.clear();
    this.release();
    this.pictures.clear();
  }

  /** Calls `callback` each time another wallpaper is drawn, until the returned function is called. */
  watch(callback: () => void): () => void {
    this.listeners.add(callback);
    this.follow();
    return () => {
      this.listeners.delete(callback);
      if (this.listeners.size > 0) return;
      this.release();
      this.pictures.clear();
    };
  }

  private follow(): void {
    this.release();
    for (const manager of managers()) this.followed.set(manager, manager.connect('changed', () => this.notify()));
  }

  private release(): void {
    for (const [manager, id] of this.followed) {
      try {
        manager.disconnect(id);
      } catch {
        // The manager may already be gone with its monitor.
      }
    }
    this.followed.clear();
  }

  private notify(): void {
    for (const listener of [...this.listeners]) listener();
  }

  /** The colour under each area of the stage, all on the monitor of the first one; null where the wallpaper cannot be read. */
  private async colorsUnder(areas: readonly Rect[]): Promise<(Rgb | null)[]> {
    const backdrop = areas[0] ? await this.backdropAt(areas[0]) : null;
    return areas.map((area) => backdrop && colorUnder(area, backdrop));
  }

  /** The colour seen first in the wallpaper of the main screen; null where it cannot be read. */
  async mainColor(): Promise<Rgb | null> {
    const monitor = (Main.layoutManager as any).primaryMonitor as Rect | null;
    const backdrop = monitor && await this.backdropAt(monitor);
    return backdrop && (backdrop.pixels ? mainColor(backdrop.pixels) : backdrop.color);
  }

  private async backdropAt(area: Rect): Promise<Backdrop | null> {
    const [x, y] = [area.x + area.width / 2, area.y + area.height / 2];
    const { monitors } = Main.layoutManager as any;
    const index = monitors.findIndex((one: Rect) => x >= one.x && x < one.x + one.width && y >= one.y && y < one.y + one.height);
    return (await this.shownOn(index))?.backdrop ?? null;
  }

  /** What a screen shows: its wallpaper, the file it comes from and the actor that draws it. */
  async shownOn(index: number): Promise<{ readonly backdrop: Backdrop; readonly file: Gio.File; readonly actor: Clutter.Actor } | null> {
    const { monitors } = Main.layoutManager as any;
    const actor = managers().find((manager) => manager._monitorIndex === index)?.backgroundActor;
    const background = actor?.content?.background;
    if (!background || !monitors[index]) return null;
    const { x: left, y: top, width, height, geometry_scale: scale } = monitors[index];
    const [known, color] = Cogl.Color.from_string(background._settings.get_string('primary-color'));
    const style: number = background._file ? background._style : STYLE.NONE;
    // A slide show has its pictures apart.
    const file: Gio.File | undefined = background._animation?.keyFrameFiles?.[0] ?? background._file;
    const picture = style === STYLE.NONE || !file ? null : await this.picture(file);
    if (style !== STYLE.NONE && !picture) return null;
    const backdrop = {
      pixels: picture?.pixels ?? null, size: picture?.size ?? { width: 1, height: 1 }, style, scale: scale ?? 1,
      monitor: { x: left, y: top, width, height }, screen: { x: 0, y: 0, width: global.screen_width, height: global.screen_height },
      color: known ? [color.red, color.green, color.blue] as const : [0, 0, 0] as const,
    };
    return { backdrop, file: file ?? Gio.File.new_for_path('/'), actor };
  }

  /** Read once, until the file changes: GNOME Settings writes every wallpaper in the same one. */
  private async picture(file: Gio.File): Promise<Picture | null> {
    try {
      const info = await gioCall<Gio.FileInfo>((done) => file.query_info_async('time::changed', Gio.FileQueryInfoFlags.NONE, 0, this.cancellable, done),
        (source, result) => source.query_info_finish(result));
      const key = `${file.get_uri()} ${info.get_attribute_uint64('time::changed')}`;
      const reading = this.pictures.get(key) ?? this.read(file);
      // The last one used is the last one dropped.
      this.pictures.delete(key);
      this.pictures.set(key, reading);
      for (const old of [...this.pictures.keys()].slice(0, -KEPT)) this.pictures.delete(old);
      return await reading;
    } catch {
      return null;
    }
  }

  private async read(file: Gio.File): Promise<Picture | null> {
    try {
      const pixbuf = await readPicture<GdkPixbuf.Pixbuf>(GdkPixbuf, file, SIZE, SIZE, this.cancellable);
      const [, width, height] = await gioCall<[unknown, number, number]>(
        (done) => GdkPixbuf.Pixbuf.get_file_info_async(file.get_path()!, this.cancellable, done),
        (_source, result) => GdkPixbuf.Pixbuf.get_file_info_finish(result) as [unknown, number, number]);
      return {
        pixels: { bytes: pixbuf.read_pixel_bytes().toArray(), width: pixbuf.width, height: pixbuf.height, channels: pixbuf.n_channels, rowstride: pixbuf.rowstride },
        size: width > 0 && height > 0 ? { width, height } : { width: pixbuf.width, height: pixbuf.height },
      };
    } catch (error) {
      if (!this.cancellable.is_cancelled()) console.warn('g-os: wallpaper under the widgets:', error);
      return null;
    }
  }
}
