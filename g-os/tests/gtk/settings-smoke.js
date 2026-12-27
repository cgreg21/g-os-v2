// The settings written together: GLib stops the program when more than 255 keys change at once, and a full profile changes more.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import System from 'system';

const extension = GLib.build_filenamev([GLib.get_current_dir(), 'build', 'gtk-test']);
const {applySettings, currentSettings} = await import(`file://${extension}/core/services/profile-store.js`);
const source = Gio.SettingsSchemaSource.new_from_directory(`${extension}/schemas`, Gio.SettingsSchemaSource.get_default(), false);
const schema = source.lookup('org.gnome.shell.extensions.g-os-2', false);
const settings = new Gio.Settings({settings_schema: schema});

let failures = 0;
const check = (condition, message) => {
    print(`${condition ? 'ok' : 'ÉCHEC'} - ${message}`);
    if (!condition)
        failures += 1;
};

/** A value that is not the default one, for the types that have one at hand. */
const other = key => {
    const value = settings.get_default_value(key);
    const [kind, range] = schema.get_key(key).get_range().deepUnpack();
    if (value.is_of_type(new GLib.VariantType('b')))
        return new GLib.Variant('b', !value.unpack());
    if (kind !== 'range')
        return value.is_of_type(new GLib.VariantType('as')) ? new GLib.Variant('as', ['essai']) : null;
    const [least, most] = range.deepUnpack();
    return new GLib.Variant(value.get_type_string(), value.unpack() === least ? most : least);
};
const everything = {};
for (const key of schema.list_keys()) {
    const value = other(key);
    if (value)
        everything[key] = value.print(false);
}
let heard = 0;
settings.connect('changed', () => { heard += 1; });
applySettings(settings, everything);
while (GLib.MainContext.default().iteration(false)) {}
const changed = Object.keys(currentSettings(settings)).length;
check(changed > 200 && heard >= changed, `un profil complet s’applique (${changed} réglages)`);
applySettings(settings, {});
while (GLib.MainContext.default().iteration(false)) {}
check(!Object.keys(currentSettings(settings)).length, 'et tout revient aux valeurs par défaut');
System.exit(failures > 0 ? 1 : 0);
