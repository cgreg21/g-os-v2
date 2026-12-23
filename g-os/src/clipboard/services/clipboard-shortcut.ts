import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

/** GNOME opens its notification list with Super+V too; the bar of g-os has its own. */
const GNOME_BINDING = 'toggle-message-tray';
const MODES = Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW | Shell.ActionMode.POPUP;

function bind(name: string, settings: Gio.Settings, run: () => void): void {
  Main.wm.addKeybinding(name, settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, MODES, run);
}

/**
 * Binds the shortcut of the history. While it is bound, GNOME's own binding only keeps its other keys: its setting is
 * left as it is, and used again by the returned function.
 */
export function bindClipboardShortcut(name: string, settings: Gio.Settings, run: () => void): () => void {
  const gnome = new Gio.Settings({ schema_id: 'org.gnome.shell.keybindings' });
  const others = new Gio.Settings({ settings_schema: gnome.settings_schema, backend: Gio.memory_settings_backend_new() });
  const taken = settings.get_strv(name).map((key) => key.toLowerCase());
  others.set_strv(GNOME_BINDING, gnome.get_strv(GNOME_BINDING).filter((key) => !taken.includes(key.toLowerCase())));
  const toggleTray = () => Main.panel.toggleCalendar();
  Main.wm.removeKeybinding(GNOME_BINDING);
  bind(GNOME_BINDING, others, toggleTray);
  bind(name, settings, run);
  return () => {
    Main.wm.removeKeybinding(name);
    Main.wm.removeKeybinding(GNOME_BINDING);
    bind(GNOME_BINDING, gnome, toggleTray);
  };
}
