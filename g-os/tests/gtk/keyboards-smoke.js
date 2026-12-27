// The keyboards in the preferences: each one met is a row, which gives it its layout. Everything is in memory.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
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
        all.push(child, ...descendants(child));
    return all;
};
const flush = () => {
    for (let i = 0; i < 300 && GLib.MainContext.default().iteration(false); i++) {}
};
const layouts = () => settings.get_value('keyboard-layouts').deepUnpack();

Adw.init();
new Gio.Settings({schema_id: 'org.gnome.desktop.input-sources'}).set_value('sources', new GLib.Variant('a(ss)', [['xkb', 'fr'], ['xkb', 'us+alt-intl']]));
settings.set_value('keyboard-layouts', new GLib.Variant('a{ss}', {'0001:0001': 'xkb:us+alt-intl'}));
const window = new Adw.PreferencesWindow({default_width: 900, default_height: 1000});
fillPreferences(window, settings, extension);
window.present();
flush();
const page = descendants(window).find(child => child instanceof Adw.PreferencesPage && child.name === 'system-page');
const row = title => descendants(page).find(child => child instanceof Adw.PreferencesRow && child.title === title);
check(row('Une disposition par clavier')?.active, 'la reconnaissance du clavier est active');
check(!row('Clavier <A> & B'), 'aucun clavier avant d’en avoir vu un');

settings.set_string('keyboards-known', JSON.stringify([
    {id: '0001:0001', title: 'Clavier de l’ordinateur', pointer: false},
    {id: '3151:4011', title: 'Clavier <A> & B', pointer: false},
    {id: '046d:404d', title: 'Clavier et souris', pointer: true},
]));
flush();
const [own, plain, both] = ['Clavier de l’ordinateur', 'Clavier <A> & B', 'Clavier et souris'].map(row);
check(own && plain && both, 'chaque clavier connu a sa ligne');
check(own?.selected === 2 && plain?.selected === 0 && both?.selected === 0, 'chacun montre sa disposition');
check(plain?.model.get_string(0) === 'La première de la liste' && both?.model.get_string(0) === 'Ne rien changer', 'sans disposition à lui, la ligne dit ce qui se passe');

plain.selected = 1;
flush();
check(layouts()['3151:4011'] === 'xkb:fr' && layouts()['0001:0001'] === 'xkb:us+alt-intl', 'un choix ne touche que son clavier');
row('Clavier de l’ordinateur').selected = 0;
flush();
check(!('0001:0001' in layouts()) && layouts()['3151:4011'] === 'xkb:fr', 'et peut être retiré');
settings.set_value('keyboard-layouts', new GLib.Variant('a{ss}', {'046d:404d': 'xkb:fr'}));
flush();
check(row('Clavier et souris').selected === 1 && row('Clavier <A> & B').selected === 0, 'une disposition apprise en tapant se voit aussitôt');
settings.set_boolean('keyboard-auto', false);
flush();
check(!row('Clavier et souris').sensitive, 'option coupée, les lignes ne servent plus');
System.exit(failures > 0 ? 1 : 0);
