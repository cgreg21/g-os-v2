import Gio from 'gi://Gio';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import { accentOf } from '../../common/models/accents.ts';
import { call } from '../../common/services/gio-call.ts';
import { readPicture } from '../../common/services/read-picture.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';

const ENABLED = 'accent-auto';
/**
 * The picture last followed, the accent it gave, and the one of the user, given back when the option is turned off. The
 * same picture is only followed once, so an accent chosen by hand stays until the next one.
 */
const STATE = 'accent-state';
const ACCENT = 'accent-color';
const SCHEME = 'color-scheme';
const OPTIONS = 'picture-options';
/** Several settings change together, and a picture may still be being written. */
const SETTLE = 500;
/** The size a picture is read at: enough for its colours. */
const SIZE = 64;

/** Gives GNOME the accent colour closest to the wallpaper. */
export class WallpaperAccentService implements Service {
  private readonly scope = new ResourceScope();
  /** What runs only while the option is on. */
  private active = new ResourceScope();
  private readonly desktop = new Gio.Settings({ schema_id: 'org.gnome.desktop.interface' });
  private readonly background = new Gio.Settings({ schema_id: 'org.gnome.desktop.background' });

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    this.settings.watch([ENABLED], () => this.sync(), this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.active.dispose();
  }

  private sync(): void {
    this.active.dispose();
    const active = this.active = new ResourceScope();
    if (!this.settings.bool(ENABLED)) {
      this.giveBack();
      return;
    }
    const tasks = createGLibTaskScheduler();
    let monitor: Gio.FileMonitor | null = null;
    let reading = new Gio.Cancellable();
    const follow = () => {
      reading.cancel();
      monitor?.cancel();
      reading = new Gio.Cancellable();
      if (this.background.get_string(OPTIONS) === 'none') return;
      const file = Gio.File.new_for_uri(this.background.get_string(this.desktop.get_string(SCHEME) === 'prefer-dark' ? 'picture-uri-dark' : 'picture-uri'));
      // GNOME Settings writes every wallpaper in the same file.
      monitor = file.monitor_file(Gio.FileMonitorFlags.NONE, null);
      monitor.connect('changed', soon);
      void this.follow(file, reading);
    };
    const soon = () => tasks.timeout('follow', SETTLE, follow);
    active.add(() => {
      tasks.destroy();
      reading.cancel();
      monitor?.cancel();
    });
    for (const key of ['picture-uri', 'picture-uri-dark', OPTIONS]) active.connect(this.background, `changed::${key}`, soon);
    active.connect(this.desktop, `changed::${SCHEME}`, soon);
    follow();
  }

  private async follow(file: Gio.File, reading: Gio.Cancellable): Promise<void> {
    try {
      // Not the date of the picture: a copy of it can keep the one of the original.
      const info = await call<Gio.FileInfo>((done) => file.query_info_async('time::changed', Gio.FileQueryInfoFlags.NONE, 0, reading, done),
        (source, result) => source.query_info_finish(result));
      const picture = `${file.get_uri()} ${info.get_attribute_uint64('time::changed')}`;
      const [last, given, own] = this.settings.strv(STATE);
      if (picture === last) return;
      const pixels = await readPicture(file, SIZE, SIZE, reading);
      if (reading.is_cancelled()) return;
      const accent = accentOf({ bytes: pixels.read_pixel_bytes().toArray(), width: pixels.width, height: pixels.height,
        channels: pixels.n_channels, rowstride: pixels.rowstride });
      const current = this.desktop.get_string(ACCENT);
      this.settings.setStrv(STATE, [picture, accent, own !== undefined && current === given ? own : current]);
      if (current !== accent) this.desktop.set_string(ACCENT, accent);
    } catch (error) {
      if (!reading.is_cancelled()) console.warn('g-os: accent of the wallpaper:', error);
    }
  }

  /** An accent chosen by hand in the meantime stays. */
  private giveBack(): void {
    const [, given, own] = this.settings.strv(STATE);
    if (own === undefined) return;
    this.settings.setStrv(STATE, []);
    if (this.desktop.get_string(ACCENT) === given) this.desktop.set_string(ACCENT, own);
  }
}
