import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { errorMessage } from 'gnome-extension-framework/runtime';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { HIDDEN_MENUBAR_THEME, hiddenMenubarStyle } from '../models/hidden-menubar.ts';

const KEY = 'gtk-key-theme';
const PREVIOUS = 'global-menu-previous-key-theme';
const THEMES = GLib.build_filenamev([GLib.get_home_dir(), '.themes']);
const styleOf = (folder: string, name: string) => GLib.build_filenamev([folder, name, 'gtk-3.0', 'gtk-keys.css']);

/**
 * Folds the menu bar of GTK 3 windows (wxWidgets too) while the global menu shows it. GTK 3 reads, live, a small
 * style of its own for the keys ("key theme"): the style and the theme of the user stay as they are, and running
 * applications follow at once. Qt and LibreOffice hide their bar themselves when they find the registrar.
 */
export class MenubarHider {
  private readonly desktop = new Gio.Settings({ schema_id: 'org.gnome.desktop.interface' });

  constructor(private readonly settings: SettingsService) {}

  sync(hidden: boolean): void {
    const current = this.desktop.get_string(KEY);
    if (!hidden) {
      if (current === HIDDEN_MENUBAR_THEME) this.restore();
      return;
    }
    if (current !== HIDDEN_MENUBAR_THEME) this.settings.settings.set_string(PREVIOUS, this.desktop.get_user_value(KEY) ? current : '');
    if (this.write()) this.desktop.set_string(KEY, HIDDEN_MENUBAR_THEME);
  }

  /** The bars come back when g-os stops, but not each time the screen locks. */
  stop(): void {
    if (!(Main.sessionMode as unknown as { isLocked: boolean }).isLocked) this.sync(false);
  }

  private restore(): void {
    const previous = this.settings.string(PREVIOUS);
    if (previous) this.desktop.set_string(KEY, previous);
    else this.desktop.reset(KEY);
  }

  /** The shortcuts of the theme that was chosen before (Emacs…) keep working: it is read first. */
  private write(): boolean {
    const previous = this.settings.string(PREVIOUS);
    const folders = [GLib.build_filenamev([GLib.get_user_data_dir(), 'themes']), THEMES, ...GLib.get_system_data_dirs().map((dir) => GLib.build_filenamev([dir, 'themes']))];
    const imported = previous && previous !== 'Default'
      ? folders.map((folder) => styleOf(folder, previous)).find((path) => GLib.file_test(path, GLib.FileTest.EXISTS)) : undefined;
    try {
      const path = styleOf(THEMES, HIDDEN_MENUBAR_THEME);
      GLib.mkdir_with_parents(GLib.path_get_dirname(path), 0o755);
      return GLib.file_set_contents(path, hiddenMenubarStyle(imported && GLib.filename_to_uri(imported, null)));
    } catch (error) {
      console.error(`G-OS global menu: ${errorMessage(error)}`);
      return false;
    }
  }
}
