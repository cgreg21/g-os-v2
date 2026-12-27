// The reminders shared with iCloud, in the preferences: the option, where it stands, and the button to sign in. Everything is in memory.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import System from 'system';

const extension = GLib.build_filenamev([GLib.get_current_dir(), 'build', 'gtk-test']);
const {fillPreferences} = await import(`file://${extension}/prefs/services/window.js`);
const {stateText} = await import(`file://${extension}/reminders/models/icloud-state.js`);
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

Adw.init();
// A false terminal, first in the path: nothing opens, and what it is asked to run is kept.
const folder = GLib.dir_make_tmp('g-os-terminal-XXXXXX');
const terminal = `${folder}/xdg-terminal-exec`;
GLib.file_set_contents(terminal, `#!/bin/sh\necho "$@" > '${folder}/asked'\n`);
GLib.spawn_command_line_sync(`chmod +x ${terminal}`);
GLib.setenv('PATH', `${folder}:${GLib.getenv('PATH')}`, true);

const window = new Adw.PreferencesWindow();
fillPreferences(window, settings, extension);
window.present();
flush();
const page = descendants(window).find(child => child instanceof Adw.PreferencesPage && child.name === 'tools-page');
const row = title => descendants(page).find(child => child instanceof Adw.PreferencesRow && child.title === title);
const button = () => descendants(row('Compte Apple')).find(child => child instanceof Gtk.Button);
check(row('Synchroniser avec iCloud')?.active === false && !row('Compte Apple').sensitive, 'rien n’est synchronisé sans le demander');
row('Synchroniser avec iCloud').active = true;
flush();
check(settings.get_boolean('reminders-icloud') && row('Compte Apple').sensitive, 'l’option ouvre la connexion');
check(row('Compte Apple').subtitle === stateText('') && button().label === 'Se connecter…', 'la ligne dit comment faire');
settings.set_string('reminders-icloud-state', 'list');
flush();
check(row('Compte Apple').subtitle.includes('Créez une liste') && button().label === 'Se reconnecter…', 'et où en est la synchronisation');
button().emit('clicked');
let asked = '';
for (let tries = 0; tries < 100 && !asked; tries++) {
    GLib.usleep(20000);
    flush();
    if (GLib.file_test(`${folder}/asked`, GLib.FileTest.EXISTS))
        asked = new TextDecoder().decode(GLib.file_get_contents(`${folder}/asked`)[1]).trim();
}
check(asked === `bash ${extension}/icloud/connect.sh` && GLib.file_test(asked.slice(5), GLib.FileTest.EXISTS), 'le bouton ouvre la connexion dans un terminal');
System.exit(failures > 0 ? 1 : 0);
