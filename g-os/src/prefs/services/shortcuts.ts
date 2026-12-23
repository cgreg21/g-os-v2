import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';

/** The shortcuts of g-os, by the setting that holds them. */
export const SHORTCUTS: Readonly<Record<string, string>> = {
    'drop-terminal': 'Terminal déroulant',
    'clipboard-history': 'Historique du presse-papiers',
    'spotlight-search': 'Recherche',
    'tiling-left': 'Fenêtre à gauche',
    'tiling-right': 'Fenêtre à droite',
    'tiling-up': 'Fenêtre en haut',
    'tiling-down': 'Fenêtre en bas',
};
const MEDIA_KEYS = 'org.gnome.settings-daemon.plugins.media-keys';
/** Where GNOME keeps its own shortcuts. */
const GNOME_SCHEMAS = ['org.gnome.desktop.wm.keybindings', 'org.gnome.shell.keybindings', 'org.gnome.mutter.keybindings',
    'org.gnome.mutter.wayland.keybindings', MEDIA_KEYS];
/** The clipboard history takes this one over while it is on (clipboard-shortcut.ts). */
const RELEASED: Readonly<Record<string, string>> = {'clipboard-history': 'toggle-message-tray'};
const MAIN_MODIFIERS = Gdk.ModifierType.CONTROL_MASK | Gdk.ModifierType.ALT_MASK | Gdk.ModifierType.SUPER_MASK;

/** One form for each shortcut: <Primary> is <Control>, and the order of the keys does not count. */
function normal(accelerator: string): string {
    const [ok, key, modifiers] = Gtk.accelerator_parse(accelerator);
    return ok && key ? Gtk.accelerator_name(Gdk.keyval_to_lower(key), modifiers!) : '';
}

/** "Super+T", or an empty text without a shortcut. */
export function shortcutLabel(accelerators: readonly string[]): string {
    const [ok, key, modifiers] = Gtk.accelerator_parse(accelerators[0] ?? '');
    return ok && key ? Gtk.accelerator_get_label(key, modifiers!) : '';
}

/** The title of a feature with its shortcut, as the markup a row expects. */
export function titleWithShortcut(title: string, accelerators: readonly string[]): string {
    const label = shortcutLabel(accelerators);
    return GLib.markup_escape_text(label ? `${title} — ${label}` : title, -1);
}

/** The shortcut made by a key and its modifiers; null while only modifiers are down, or without any main one. */
export function acceleratorOf(keyval: number, state: Gdk.ModifierType): string | null {
    const key = keyval === Gdk.KEY_ISO_Left_Tab ? Gdk.KEY_Tab : Gdk.keyval_to_lower(keyval);
    const modifiers = state & (MAIN_MODIFIERS | Gdk.ModifierType.SHIFT_MASK);
    const alone = key >= Gdk.KEY_F1 && key <= Gdk.KEY_F35;
    return Gtk.accelerator_valid(key, modifiers) && (alone || modifiers & MAIN_MODIFIERS) ? Gtk.accelerator_name(key, modifiers) : null;
}

/** What already uses a shortcut, for a message; null when it is free. */
export function shortcutOwner(settings: Gio.Settings, setting: string, accelerator: string): string | null {
    const wanted = normal(accelerator);
    const uses = (source: Gio.Settings, key: string) => source.get_strv(key).some(other => normal(other) === wanted);
    for (const [key, name] of Object.entries(SHORTCUTS)) {
        if (key !== setting && uses(settings, key)) return `« ${name} »`;
    }
    const schemas = Gio.SettingsSchemaSource.get_default()!;
    for (const id of GNOME_SCHEMAS) {
        const schema = schemas.lookup(id, true);
        if (!schema) continue;
        const source = new Gio.Settings({settings_schema: schema});
        for (const key of schema.list_keys()) {
            if (key === RELEASED[setting] || key === 'custom-keybindings') continue;
            if (schema.get_key(key).get_value_type().dup_string() === 'as' && uses(source, key))
                return `GNOME (${schema.get_key(key).get_summary() ?? key})`;
        }
    }
    return customOwner(schemas, wanted);
}

/** The shortcuts the user made in the settings of GNOME. */
function customOwner(schemas: Gio.SettingsSchemaSource, wanted: string): string | null {
    const [list, item] = [schemas.lookup(MEDIA_KEYS, true), schemas.lookup(`${MEDIA_KEYS}.custom-keybinding`, true)];
    if (!list || !item) return null;
    for (const path of new Gio.Settings({settings_schema: list}).get_strv('custom-keybindings')) {
        const custom = new Gio.Settings({settings_schema: item, path});
        if (normal(custom.get_string('binding')) === wanted) return `« ${custom.get_string('name')} »`;
    }
    return null;
}
