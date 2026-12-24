import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { gioCall } from 'gnome-extension-framework/runtime';

const FOLDER = GLib.build_filenamev([GLib.get_user_cache_dir(), 'g-os', 'covers']);

/** Brings the cover of the current track to this computer: some players, like Spotify, only give a web address. */
export class WebCover {
  private wanted = '';
  /** The copy of the wanted cover; empty while it is not there. */
  private copy = '';

  constructor(private readonly arrived: () => void) {}

  /** The address of a local file; empty while the cover comes, or when it cannot be read. */
  local(uri: string): string {
    if (!/^https?:/i.test(uri)) return uri;
    if (uri !== this.wanted) void this.bring(uri);
    return this.copy;
  }

  stop(): void {
    this.wanted = '';
    this.clear();
  }

  private clear(): void {
    if (this.copy) Gio.File.new_for_uri(this.copy).delete_async(GLib.PRIORITY_DEFAULT, null, () => {});
    this.copy = '';
  }

  private async bring(uri: string): Promise<void> {
    this.wanted = uri;
    this.clear();
    try {
      const picture = await gioCall<Uint8Array>((done) => Gio.File.new_for_uri(uri).load_contents_async(null, done), (source, result) => source.load_contents_finish(result)[1]);
      if (uri !== this.wanted) return;
      GLib.mkdir_with_parents(FOLDER, 0o700);
      // One name for each cover: the Shell remembers the picture of an address.
      const file = Gio.File.new_for_path(GLib.build_filenamev([FOLDER, GLib.compute_checksum_for_string(GLib.ChecksumType.SHA256, uri, -1)!]));
      await gioCall((done) => file.replace_contents_bytes_async(new GLib.Bytes(picture), null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null, done),
        (source, result) => source.replace_contents_finish(result));
      if (uri !== this.wanted) return;
      this.copy = file.get_uri();
      this.arrived();
    } catch (error) {
      console.warn('g-os: cover:', error);
    }
  }
}
