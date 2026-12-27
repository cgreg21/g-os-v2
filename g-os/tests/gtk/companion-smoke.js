// GTK smoke test of the Android companion in the tools page: pairing, and removing a device.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import System from 'system';

const extension = GLib.build_filenamev([GLib.get_current_dir(), 'build', 'gtk-test']);
const {fillPreferences} = await import(`file://${extension}/prefs/services/window.js`);
const source = Gio.SettingsSchemaSource.new_from_directory(`${extension}/schemas`, Gio.SettingsSchemaSource.get_default(), false);
const settings = new Gio.Settings({settings_schema: source.lookup('org.gnome.shell.extensions.g-os-2', false)});

let failures = 0;
const check = (condition, message) => {
    print(`${condition ? 'ok' : 'ÉCHEC'} - ${message}`);
    if (!condition)
        failures += 1;
};
const descendants = widget => {
    const all = [];
    for (let child = widget.get_first_child(); child; child = child.get_next_sibling())
        all.push(child, ...(child instanceof Gtk.ListBase ? [] : descendants(child)));
    return all;
};
const flush = () => {
    while (GLib.MainContext.default().iteration(false)) {}
};

Adw.init();
const window = new Adw.PreferencesWindow({default_width: 1100, default_height: 1500});
const device = (id, name) => ({id, name, hash: `h${id}`});
settings.set_string('companion-devices', JSON.stringify([device('a', 'Pixel <de> Greg'), device('b', 'Tablette')]));
fillPreferences(window, settings, extension);
window.present();
flush();
const tools = descendants(window).find(child => child instanceof Adw.PreferencesPage && child.name === 'tools-page');
const row = title => descendants(tools).find(child => child instanceof Adw.PreferencesRow && child.title === title);
const button = (parent, name) => descendants(parent).find(child => child instanceof Gtk.Button && (child.label === name || child.tooltip_text === name));

check(row('Accepter les appareils associés')?.active === false, 'le réseau reste fermé tant que l’option n’est pas choisie');
check(row('Pixel <de> Greg') && row('Tablette'), 'les appareils associés sont listés par leur nom');
button(row('Associer un appareil'), 'Afficher le code…').emit('clicked');
flush();
check(settings.get_boolean('companion-pairing'), 'le code est demandé au Shell');
button(row('Pixel <de> Greg'), 'Ne plus accepter cet appareil').emit('clicked');
flush();
const left = JSON.parse(settings.get_string('companion-devices'));
check(left.length === 1 && left[0].id === 'b' && left[0].hash === 'hb', 'seul l’appareil retiré est oublié');
check(!row('Pixel <de> Greg') && row('Tablette'), 'sa ligne disparaît tout de suite');
System.exit(failures ? 1 : 0);
