import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import type { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';

/** The parts of g-os that Files loads (`nautilus/`), and the setting of each. */
const PARTS = {
  'dock-file-progress': 'g-os-progress.py',
  'dock-files-menu': 'g-os-dock.py',
} as const;
const LINK = 'standard::is-symlink,standard::symlink-target';

/**
 * What Files does for the Dock: it tells how far its copies are, and its menu adds folders. Each part is linked where
 * nautilus-python looks. The links stay when g-os stops, as it does each time the screen is locked: Files only reads
 * them when it starts.
 */
export class FilesExtensionService implements Service {
  private readonly scope = new ResourceScope();

  constructor(private readonly extension: Extension, private readonly settings: SettingsService) {}

  start(): void {
    const keys = Object.keys(PARTS) as (keyof typeof PARTS)[];
    this.settings.watch(keys, () => keys.forEach((key) => this.sync(key)), this.scope);
    keys.forEach((key) => this.sync(key));
  }

  stop(): void {
    this.scope.dispose();
  }

  private sync(key: keyof typeof PARTS): void {
    const target = this.extension.dir.get_child('nautilus').get_child(PARTS[key]).get_path()!;
    const folder = Gio.File.new_for_path(GLib.build_filenamev([GLib.get_user_data_dir(), 'nautilus-python', 'extensions']));
    const link = folder.get_child(PARTS[key]);
    const wanted = this.settings.bool(key);
    try {
      const present = this.read(link);
      // A file of the user is left alone.
      if (present && !present.get_is_symlink()) return;
      if (present?.get_symlink_target() === (wanted ? target : undefined)) return;
      if (present) link.delete(null);
      if (!wanted) return;
      if (!folder.query_exists(null)) folder.make_directory_with_parents(null);
      link.make_symbolic_link(target, null);
    } catch (error) {
      console.warn('G-OS : l’extension de Fichiers n’a pas pu être mise en place', error);
    }
  }

  private read(link: Gio.File): Gio.FileInfo | null {
    try {
      return link.query_info(LINK, Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, null);
    } catch {
      return null;
    }
  }
}
