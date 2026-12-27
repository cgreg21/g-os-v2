import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { ResourceScope, gioCall, watchFile } from 'gnome-extension-framework/runtime';
import { createTaskScheduler } from 'gnome-extension-framework/ui';

const PICTURES = ['picture-uri', 'picture-uri-dark'] as const;
const OPTIONS = 'picture-options';
const SCHEME = 'color-scheme';
/** Several settings change together, and a picture may still be being written. */
const SETTLE = 500;

/** Follows the wallpaper on the screen: its file, and an `id` that changes with the picture. Both are empty without one. */
export class CompanionWallpaper {
  private readonly scope = new ResourceScope();
  private readonly tasks = createTaskScheduler();
  private followed = new ResourceScope();
  private readonly desktop = new Gio.Settings({ schema_id: 'org.gnome.desktop.interface' });
  private readonly background = new Gio.Settings({ schema_id: 'org.gnome.desktop.background' });

  constructor(private readonly found: (path: string, id: string) => void) {
    for (const key of [...PICTURES, OPTIONS]) this.scope.connect(this.background, `changed::${key}`, () => this.soon());
    this.scope.connect(this.desktop, `changed::${SCHEME}`, () => this.soon());
    this.follow();
  }

  dispose(): void {
    this.scope.dispose();
    this.followed.dispose();
    this.tasks.destroy();
  }

  private soon(): void {
    this.tasks.timeout('follow', SETTLE, () => this.follow());
  }

  private follow(): void {
    this.followed.dispose();
    const followed = this.followed = new ResourceScope();
    if (this.background.get_string(OPTIONS) === 'none') return this.found('', '');
    const dark = this.desktop.get_string(SCHEME) === 'prefer-dark';
    const file = Gio.File.new_for_uri(this.background.get_string(PICTURES[dark ? 1 : 0]));
    // GNOME Settings writes every wallpaper in the same file.
    watchFile(file, () => this.soon(), followed);
    const reading = new Gio.Cancellable();
    followed.add(() => reading.cancel());
    void this.read(file, reading);
  }

  private async read(file: Gio.File, reading: Gio.Cancellable): Promise<void> {
    try {
      const info = await gioCall<Gio.FileInfo>((done) => file.query_info_async('time::changed,standard::size', Gio.FileQueryInfoFlags.NONE, 0, reading, done),
        (source, result) => source.query_info_finish(result));
      if (!reading.is_cancelled()) this.found(file.get_path() ?? '', wallpaperId(file.get_uri(), info.get_attribute_uint64('time::changed'), info.get_size()));
    } catch {
      if (!reading.is_cancelled()) this.found('', ''); // The picture is gone.
    }
  }
}

/** The name of the file says nothing to the device. */
const wallpaperId = (uri: string, changed: number, size: number): string =>
  GLib.compute_checksum_for_string(GLib.ChecksumType.SHA256, `${uri} ${changed} ${size}`, -1)!.slice(0, 32);
