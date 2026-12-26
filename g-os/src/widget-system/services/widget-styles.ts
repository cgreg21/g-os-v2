import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import type { Catalog, CatalogEntry } from '../models/catalog.ts';
import { joinPath } from '../models/file-system.ts';
import { joinedStyles } from '../models/joined-styles.ts';
import type { GioFileSystem } from './gio-file-system.ts';

/**
 * The stylesheets of the widgets in use, one per widget id. Those that come with g-os are loaded as one; each of the
 * user's stays alone, so that a mistake in one of them does not spoil the others.
 */
export class WidgetStylesheets {
  private readonly loaded = new Map<string, () => void>();

  constructor(private readonly fs: GioFileSystem) {}

  sync(catalog: Catalog): void {
    const styled = [...catalog.entries.values()].filter(({ manifest }) => manifest.css);
    const wanted = new Map(styled.filter(({ origin }) => origin !== 'bundled').map((entry) => {
      const uri = this.fs.uri(this.pathOf(entry));
      return [uri, () => Gio.File.new_for_uri(uri)] as const;
    }));
    const bundled = styled.filter(({ origin }) => origin === 'bundled');
    if (bundled.length > 0) {
      const text = joinedStyles(bundled.map((entry) => {
        const path = this.pathOf(entry);
        return { text: this.fs.readText(path), folder: this.fs.uri(GLib.path_get_dirname(path)) };
      }));
      const name = `widgets-${GLib.compute_checksum_for_string(GLib.ChecksumType.SHA256, text, -1)!.slice(0, 16)}.css`;
      wanted.set(name, () => this.write(name, text));
    }
    for (const [key, unload] of this.loaded) {
      if (wanted.has(key)) continue;
      unload();
      this.loaded.delete(key);
    }
    for (const [key, file] of wanted) if (!this.loaded.has(key)) this.load(key, file());
  }

  clear(): void {
    for (const unload of this.loaded.values()) unload();
    this.loaded.clear();
  }

  private pathOf({ directory, manifest }: CatalogEntry): string {
    return joinPath(directory, manifest.css!);
  }

  private load(key: string, file: Gio.File): void {
    const theme = St.ThemeContext.get_for_stage(global.stage as any).get_theme();
    theme.load_stylesheet(file);
    this.loaded.set(key, () => theme.unload_stylesheet(file));
  }

  /** Writes the common stylesheet in the cache, in place of the former one: the Shell knows a stylesheet by its name. */
  private write(name: string, text: string): Gio.File {
    const folder = joinPath(GLib.get_user_cache_dir(), 'g-os-2', 'widget-styles');
    this.fs.makeDirectory(folder);
    for (const { name: other } of this.fs.list(folder)) {
      if (/^widgets-[0-9a-f]{16}\.css$/.test(other) && other !== name) this.fs.remove(joinPath(folder, other));
    }
    const path = joinPath(folder, name);
    this.fs.writeTextAtomic(path, text);
    return Gio.File.new_for_path(path);
  }
}
