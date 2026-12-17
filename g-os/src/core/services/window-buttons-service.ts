import Gio from 'gi://Gio';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import type { Service } from '../../app/service.ts';
import type { SettingsService } from './settings-service.ts';

const LEFT_LAYOUT = 'close,minimize,maximize:';

/**
 * "Boutons de fenêtre à gauche": sets the GNOME button layout and keeps the previous value in
 * window-button-layout-backup, so it is restored when the option or g-os is turned off.
 */
export class WindowButtonsService implements Service {
  private readonly scope = new ResourceScope();
  private wm: Gio.Settings | undefined;

  constructor(private readonly settings: SettingsService) {}

  start(): void {
    this.settings.watch(['window-buttons-left'], () => this.sync(), this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.restore();
  }

  private windowSettings(): Gio.Settings {
    this.wm ??= new Gio.Settings({ schema_id: 'org.gnome.desktop.wm.preferences' });
    return this.wm;
  }

  private sync(): void {
    const settings = this.settings.settings;
    if (!settings.get_boolean('window-buttons-left')) {
      this.restore();
      return;
    }
    if (settings.get_strv('window-button-layout-backup').length > 0) return;
    const wm = this.windowSettings();
    if (!wm.is_writable('button-layout')) {
      Main.notifyError('Disposition des boutons indisponible', 'Le réglage système est verrouillé.');
      return;
    }
    const previous = wm.get_user_value('button-layout');
    const backup = previous ? ['user', previous.unpack() as string] : ['default'];
    if (!settings.set_strv('window-button-layout-backup', backup)) return;
    if (!wm.set_string('button-layout', LEFT_LAYOUT)) settings.set_strv('window-button-layout-backup', []);
  }

  private restore(): void {
    const settings = this.settings.settings;
    const backup = settings.get_strv('window-button-layout-backup');
    if (backup.length === 0) return;
    const wm = this.windowSettings();
    if (wm.get_string('button-layout') === LEFT_LAYOUT) {
      if (!wm.is_writable('button-layout')) return;
      if (backup[0] === 'default') wm.reset('button-layout');
      else if (backup[0] === 'user' && backup.length === 2 && !wm.set_string('button-layout', backup[1]!)) return;
    }
    settings.set_strv('window-button-layout-backup', []);
  }
}
