import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import Soup from 'gi://Soup?version=3.0';

const ICON_SIZE = 144;
const COVER_SIZE = 640;
const MAX_ICONS = 400;
/** The longest side of the wallpaper: more would not show on a tablet. */
const WALLPAPER_SIZE = 1920;

/** The pictures the application shows: the wallpaper, the cover of the music and the icons, which only the Shell knows how to find. */
export class Pictures {
  private cover = '';
  private wallpaper = { path: '', id: '', bytes: null as Uint8Array | null };
  private last = 0;
  private readonly icons = new Map<string, Uint8Array>();
  private readonly waiting = new Map<number, { name: string; message: Soup.ServerMessage }>();

  constructor(private readonly tell: (event: object) => void) {}

  setCover(path: string): void {
    this.cover = path;
  }

  /** Only the cover the Shell has given: the application never names a file. */
  sendCover(message: Soup.ServerMessage): void {
    answer(message, this.cover ? picture(this.cover, COVER_SIZE) : null);
  }

  setWallpaper(path: string, id: string): void {
    this.wallpaper = { path, id, bytes: null };
  }

  /** The one the device was told of, or nothing: it may have changed since. It is read once for all the devices. */
  sendWallpaper(message: Soup.ServerMessage, id: string): void {
    const { wallpaper } = this;
    if (!wallpaper.path || id !== wallpaper.id) return answer(message, null);
    wallpaper.bytes ??= photo(wallpaper.path, WALLPAPER_SIZE);
    answer(message, wallpaper.bytes, 'image/jpeg');
  }

  sendIcon(message: Soup.ServerMessage, name: string): void {
    const known = this.icons.get(name);
    if (known) return answer(message, known);
    const n = ++this.last;
    this.waiting.set(n, { name, message });
    message.connect('finished', () => this.waiting.delete(n));
    message.pause();
    this.tell({ e: 'icon', n, name });
  }

  iconFound(n: number, path: string): void {
    const waiting = this.waiting.get(n);
    if (!waiting) return;
    this.waiting.delete(n);
    const bytes = path ? picture(path, ICON_SIZE) : null;
    if (bytes && this.icons.size < MAX_ICONS) this.icons.set(waiting.name, bytes);
    answer(waiting.message, bytes);
    waiting.message.unpause();
  }
}

function answer(message: Soup.ServerMessage, bytes: Uint8Array | null, type = 'image/png'): void {
  if (!bytes) return message.set_status(404, null);
  message.set_status(200, null);
  message.set_response(type, Soup.MemoryUse.COPY, bytes);
}

/** A picture as PNG, at most `size` pixels wide and high. */
function picture(path: string, size: number): Uint8Array | null {
  try {
    const pixbuf = path.startsWith('resource://')
      ? GdkPixbuf.Pixbuf.new_from_stream_at_scale(Gio.File.new_for_uri(path).read(null), size, size, true, null)
      : GdkPixbuf.Pixbuf.new_from_file_at_scale(path, size, size, true);
    const [saved, bytes] = pixbuf!.save_to_bufferv('png', [], []);
    return saved ? bytes : null;
  } catch {
    return null; // Not a picture, or it is gone.
  }
}

/** A photograph as JPEG, never larger than it is. */
function photo(path: string, size: number): Uint8Array | null {
  try {
    const [, width, height] = GdkPixbuf.Pixbuf.get_file_info(path);
    const longest = Math.max(width, height);
    const pixbuf = longest > size ? GdkPixbuf.Pixbuf.new_from_file_at_scale(path, size, size, true) : GdkPixbuf.Pixbuf.new_from_file(path);
    const [saved, bytes] = pixbuf!.save_to_bufferv('jpeg', ['quality'], ['88']);
    return saved ? bytes : null;
  } catch {
    return null; // Not a picture this computer can read.
  }
}
