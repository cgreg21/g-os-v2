import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { errorMessage } from 'gnome-extension-framework/runtime';
import { gioIcon } from 'gnome-extension-framework/ui';

/** Small actions on applications shared by the panel, the Dock and the desktop. */
export function lookupApp(...ids: string[]): Shell.App | null {
  const system = Shell.AppSystem.get_default();
  for (const id of ids) {
    const app = system.lookup_app(id);
    if (app) return app;
  }
  return null;
}

/** Hides the overview, then opens the application. Returns false when it is not installed. */
export function activateApp(...ids: string[]): boolean {
  const app = lookupApp(...ids);
  if (!app) return false;
  Main.overview.hide();
  app.activate();
  return true;
}

export const SETTINGS_APP = 'org.gnome.Settings.desktop';

/** Opens a panel of GNOME Settings, or Settings itself when that panel has no launcher. */
export function openSettingsPanel(panel: string): void {
  lookupApp(`gnome-${panel}-panel.desktop`, SETTINGS_APP)?.activate();
}

export function openLocation(uri: string): void {
  Gio.AppInfo.launch_default_for_uri_async(uri, global.create_app_launch_context(global.get_current_time(), -1), null,
    (_source, result) => {
      try {
        Gio.AppInfo.launch_default_for_uri_finish(result);
      } catch (error) {
        Main.notifyError('Impossible d’ouvrir cet emplacement', errorMessage(error));
      }
    });
}

/** Icon of the applications button of the panel or the Dock: a chosen file, a theme icon, or the GNOME logo. */
export function launcherIcon(settings: Gio.Settings, target: 'panel' | 'dock', dir: Gio.File): Gio.Icon {
  const file = settings.get_string(`${target}-launcher-icon-file`);
  if (file) return new Gio.FileIcon({ file: Gio.File.new_for_path(file) });
  const name = settings.get_string(`${target}-launcher-icon-name`);
  return name && name !== 'gnome-logo-symbolic' ? gioIcon(name) : gnomeLogo(dir);
}

export function gnomeLogo(dir: Gio.File): Gio.Icon {
  return new Gio.FileIcon({ file: dir.get_child('icons').get_child('gnome-logo-symbolic.svg') });
}
