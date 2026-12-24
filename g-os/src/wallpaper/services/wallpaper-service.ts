import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope, folderBatches } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { ClockService } from '../../core/services/clock-service.ts';
import type { GameModeService } from '../../core/services/game-mode-service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { nextPicture, wallpaperPeriod, type WallpaperInterval } from '../models/wallpaper-rotation.ts';

const ENABLED = 'wallpaper-enabled';
const FOLDER = 'wallpaper-folder';
const INTERVAL = 'wallpaper-interval';
const SHUFFLED = 'wallpaper-shuffled';
/** The period of the last change; the preferences empty it to ask for another picture. */
const PERIOD = 'wallpaper-period';
/** The wallpaper of the user, given back when the option is turned off. */
const BACKUP = 'wallpaper-backup';
const PICTURES = ['picture-uri', 'picture-uri-dark'] as const;

/** Changes the wallpaper to another picture of a folder, at each new hour, day or week. */
export class WallpaperService implements Service {
  private readonly scope = new ResourceScope();
  private readonly background = new Gio.Settings({ schema_id: 'org.gnome.desktop.background' });
  /** Stops reading a folder that is no longer the one to read. */
  private reading: Gio.Cancellable | null = null;

  constructor(private readonly settings: SettingsService, private readonly clock: ClockService, private readonly games: GameModeService) {}

  start(): void {
    this.settings.watch([ENABLED, FOLDER, INTERVAL, PERIOD], (key) => this.changed(key), this.scope);
    // The clock ticks every minute, and at once when the computer wakes up.
    this.scope.connect(this.clock.time!, 'notify::clock', () => this.check());
    this.check();
  }

  stop(): void {
    this.scope.dispose();
    this.reading?.cancel();
    this.reading = null;
  }

  private changed(key: string): void {
    if (key === ENABLED && !this.settings.bool(ENABLED)) this.restore();
    // Another folder shows at once; another interval only counts from now on.
    else if (key === FOLDER || key === ENABLED) void this.change();
    else if (key === INTERVAL) this.settings.setString(PERIOD, this.period());
    else this.check();
  }

  private period(): string {
    return wallpaperPeriod(new Date(), this.settings.int(INTERVAL) as WallpaperInterval);
  }

  private check(): void {
    // During a game, it waits for the first minute after it.
    if (this.games.light.get()) return;
    if (this.settings.bool(ENABLED) && this.settings.string(PERIOD) !== this.period()) void this.change();
  }

  private async change(): Promise<void> {
    const folder = this.settings.string(FOLDER);
    if (!this.settings.bool(ENABLED) || !folder) return;
    this.reading?.cancel();
    const reading = this.reading = new Gio.Cancellable();
    // Written first: a folder that cannot be read is tried again at the next period, not every minute.
    this.settings.setString(PERIOD, this.period());
    try {
      const pictures = await this.pictures(Gio.File.new_for_uri(folder), reading);
      if (reading.is_cancelled()) return;
      const picture = nextPicture(pictures, this.background.get_string(PICTURES[0]), this.settings.bool(SHUFFLED));
      if (picture) this.show(picture);
      else if (pictures.length === 0) Main.notify('Fonds d’écran', 'Le dossier choisi ne contient aucune image.');
    } catch (error) {
      if (!reading.is_cancelled()) console.warn('g-os: wallpaper folder:', error);
    }
  }

  private async pictures(folder: Gio.File, cancellable: Gio.Cancellable): Promise<string[]> {
    const found: string[] = [];
    for await (const batch of folderBatches(folder, 'standard::name,standard::is-hidden,standard::fast-content-type', cancellable)) {
      for (const info of batch) {
        const type = info.get_attribute_string('standard::fast-content-type') ?? '';
        if (!info.get_is_hidden() && type.startsWith('image/')) found.push(folder.get_child(info.get_name()).get_uri());
      }
    }
    return found;
  }

  private show(picture: string): void {
    const { background, settings } = this;
    const options = background.get_string('picture-options');
    if (settings.strv(BACKUP).length === 0) settings.setStrv(BACKUP, [...PICTURES.map((key) => background.get_string(key)), options]);
    this.write(picture, picture, options === 'none' ? 'zoom' : options);
  }

  /** Writes everything at once: GNOME then fades once from a wallpaper to the other. */
  private write(light: string, dark: string, options: string): void {
    const { background } = this;
    background.delay();
    background.set_string(PICTURES[0], light);
    background.set_string(PICTURES[1], dark);
    background.set_string('picture-options', options);
    background.apply();
  }

  private restore(): void {
    this.reading?.cancel();
    const [light, dark, options] = this.settings.strv(BACKUP);
    if (light === undefined) return;
    this.settings.setStrv(BACKUP, []);
    this.settings.setString(PERIOD, '');
    // A wallpaper chosen by hand in the meantime stays.
    const shown = Gio.File.new_for_uri(this.background.get_string(PICTURES[0]));
    if (shown.has_parent(Gio.File.new_for_uri(this.settings.string(FOLDER)))) this.write(light, dark ?? light, options ?? 'zoom');
  }
}
