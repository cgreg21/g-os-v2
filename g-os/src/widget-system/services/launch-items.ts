import Gio from 'gi://Gio';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { gioIcon } from 'gnome-extension-framework/ui';
import type { LaunchItem } from '../../../types/launch-items.js';
import { readLaunchers, targetName, type Launcher } from '../../common/models/launchers.ts';
import { activateApp, lookupApp, openLocation } from '../../core/services/apps.ts';
import type { ViewScope } from '../models/view-scope.ts';

/** The exit code of a shell that did not find the program. */
const NOT_FOUND = 127;

function runCommand(command: string, name: string): void {
  const process = Gio.Subprocess.new(['sh', '-c', command], Gio.SubprocessFlags.STDOUT_SILENCE | Gio.SubprocessFlags.STDERR_SILENCE);
  process.wait_async(null, (_process: unknown, result: Gio.AsyncResult) => {
    process.wait_finish(result);
    if (process.get_successful()) return;
    const code = process.get_if_exited() ? process.get_exit_status() : 0;
    Main.notify(name, code === NOT_FOUND ? 'Cette commande est introuvable.' : code ? `La commande a échoué (code ${code}).` : 'La commande a été interrompue.');
  });
}

/** The icon a folder has in Files: some have their own, as the downloads. A remote one is not asked, it could take long. */
function folderIcon(uri: string): Gio.Icon {
  const file = Gio.File.new_for_uri(uri);
  try {
    if (file.is_native()) return file.query_info('standard::icon', Gio.FileQueryInfoFlags.NONE, null).get_icon()!;
  } catch {
    // The folder is gone: opening it says so.
  }
  return new Gio.ThemedIcon({ name: 'folder' });
}

/** What a launcher opens, with the name and the icon it has by itself; null for an application that is not installed. */
function describe({ kind, target }: Launcher, name: string): Pick<LaunchItem, 'name' | 'run'> & { readonly icon: () => Gio.Icon } | null {
  switch (kind) {
    case 'app': {
      const app = lookupApp(target);
      return app && { name: app.get_name(), icon: () => app.get_icon() ?? gioIcon('application-x-executable'), run: () => activateApp(target) };
    }
    case 'folder': return { name, icon: () => folderIcon(target), run: () => openLocation(target) };
    case 'site': return { name, icon: () => Gio.AppInfo.get_default_for_uri_scheme('https')?.get_icon() ?? gioIcon('web-browser'), run: () => openLocation(target) };
    case 'command': return { name, icon: () => Gio.ThemedIcon.new_from_names(['utilities-terminal', 'application-x-executable']), run: () => runCommand(target, name) };
  }
}

function resolve(launcher: Launcher, index: number, launched: () => void): LaunchItem[] {
  const found = describe(launcher, launcher.name || targetName(launcher));
  return found ? [{
    key: `${index}:${launcher.target}`, name: launcher.name || found.name, gicon: launcher.icon ? gioIcon(launcher.icon) : found.icon(),
    run: () => {
      launched();
      found.run();
    },
  }] : [];
}

/** What the launchers open. `launched` is called before each start. */
export const launchItems = (launchers: readonly Launcher[], launched: () => void): readonly LaunchItem[] =>
  launchers.flatMap((launcher, index) => resolve(launcher, index, launched));

/** Gives the things to open of a widget, now and each time an application is installed or removed. */
export function watchLaunchItems(value: string, callback: (items: readonly LaunchItem[]) => void, launched: () => void, scope: ViewScope): void {
  const launchers = readLaunchers(value);
  const show = scope.guard(() => callback(launchItems(launchers, launched)));
  const system = Shell.AppSystem.get_default();
  const id = system.connect('installed-changed', show);
  scope.add(() => system.disconnect(id));
  show();
}
