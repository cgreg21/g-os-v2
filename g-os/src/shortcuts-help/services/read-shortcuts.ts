import Gio from 'gi://Gio';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { SHORTCUTS } from '../../core/models/shortcuts.ts';
import { shortcutGroups, type NamedAccelerators, type ShortcutGroup } from '../models/shortcut-list.ts';

const MEDIA_KEYS = 'org.gnome.settings-daemon.plugins.media-keys';
const CUSTOM = `${MEDIA_KEYS}.custom-keybinding`;

/** Reads every shortcut again: those of the features that are on, of the user, and of GNOME. */
export function readShortcuts(settings: SettingsService): ShortcutGroup[] {
  const source = Gio.SettingsSchemaSource.get_default()!;
  const opened = new Map<string, Gio.Settings | null>();
  const open = (id: string) => {
    if (!opened.has(id)) {
      const schema = source.lookup(id, true);
      opened.set(id, schema && new Gio.Settings({ settings_schema: schema }));
    }
    return opened.get(id)!;
  };
  const read = (id: string, key: string) => {
    const found = open(id);
    return found?.settings_schema.has_key(key) ? found.get_strv(key) : [];
  };
  const own = Object.entries(SHORTCUTS).filter(([, { feature }]) => !feature || settings.bool(feature))
    .map(([key, { name }]) => ({ name, accelerators: settings.strv(key) }));
  const customSchema = source.lookup(CUSTOM, true);
  const custom: NamedAccelerators[] = customSchema ? read(MEDIA_KEYS, 'custom-keybindings').map((path) => {
    const item = new Gio.Settings({ settings_schema: customSchema, path });
    return { name: item.get_string('name'), accelerators: [item.get_string('binding')] };
  }) : [];
  return shortcutGroups(own, custom, read);
}
