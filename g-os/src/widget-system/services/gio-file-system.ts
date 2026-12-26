import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import type { WidgetFileEntry, WidgetFileSystem } from '../models/file-system.ts';

const NOFOLLOW = Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS;

/** WidgetFileSystem backed by Gio, used inside GNOME Shell. Links are never followed. */
export class GioFileSystem implements WidgetFileSystem {
  exists(path: string): boolean {
    return Gio.File.new_for_path(path).query_exists(null);
  }

  readText(path: string): string {
    const [, bytes] = Gio.File.new_for_path(path).load_contents(null);
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }

  writeTextAtomic(path: string, text: string): void {
    // replace_contents writes a temporary file and renames it over the target.
    Gio.File.new_for_path(path).replace_contents(new TextEncoder().encode(text), null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
  }

  list(path: string): WidgetFileEntry[] {
    const entries: WidgetFileEntry[] = [];
    const enumerator = Gio.File.new_for_path(path).enumerate_children('standard::name,standard::type,standard::size,time::modified,time::modified-usec', NOFOLLOW, null);
    try {
      let info;
      while ((info = enumerator.next_file(null))) {
        const type = info.get_file_type();
        entries.push({
          name: info.get_name(),
          type: type === Gio.FileType.DIRECTORY ? 'directory' : type === Gio.FileType.REGULAR ? 'file' : 'other',
          size: info.get_size(),
          modified: info.get_attribute_uint64('time::modified') * 1_000_000 + info.get_attribute_uint32('time::modified-usec'),
        });
      }
    } finally {
      enumerator.close(null);
    }
    return entries;
  }

  makeDirectory(path: string): void {
    GLib.mkdir_with_parents(path, 0o755);
  }

  copyFile(source: string, destination: string): void {
    Gio.File.new_for_path(source).copy(Gio.File.new_for_path(destination), Gio.FileCopyFlags.NOFOLLOW_SYMLINKS, null, null);
  }

  remove(path: string): void {
    const file = Gio.File.new_for_path(path);
    const type = file.query_file_type(NOFOLLOW, null);
    if (type === Gio.FileType.UNKNOWN) return;
    if (type === Gio.FileType.DIRECTORY) {
      for (const entry of this.list(path)) this.remove(`${path}/${entry.name}`);
    }
    file.delete(null);
  }

  rename(source: string, destination: string): void {
    Gio.File.new_for_path(source).move(Gio.File.new_for_path(destination), Gio.FileCopyFlags.NOFOLLOW_SYMLINKS, null, null);
  }

  uri(path: string): string {
    return Gio.File.new_for_path(path).get_uri();
  }
}
