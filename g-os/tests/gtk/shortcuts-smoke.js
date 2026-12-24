// GTK smoke test of the keyboard shortcuts of the preferences: the rows, the capture of new keys and the conflicts.
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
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
const {CONTROL_MASK: CTRL, ALT_MASK: ALT, SUPER_MASK: SUPER, SHIFT_MASK: SHIFT} = Gdk.ModifierType;

Adw.init();
const window = new Adw.PreferencesWindow();
fillPreferences(window, settings, extension);
window.present();
flush();
const feature = title => descendants(window).find(child => child instanceof Adw.ExpanderRow && child.title.startsWith(title));
const row = title => descendants(feature(title)).find(child => child instanceof Adw.ActionRow && child.title === 'Raccourci');
const shown = title => descendants(row(title)).find(child => child instanceof Adw.ShortcutLabel).accelerator;
const undo = title => descendants(row(title)).find(child => child instanceof Gtk.Button && child.tooltip_text?.startsWith('Revenir'));
const dialog = () => descendants(window).find(child => child instanceof Adw.Dialog && child.title === 'Raccourci clavier');
const refusal = () => descendants(dialog()).find(child => child instanceof Gtk.Label && child.has_css_class('error'));
const open = title => {
    row(title).emit('activated');
    flush();
};
/** Waits for the end of the closing animation. */
const closed = () => {
    for (let tries = 0; tries < 100 && dialog(); tries++) {
        GLib.usleep(20000);
        flush();
    }
    return !dialog();
};
const press = (key, state) => {
    const controllers = dialog().observe_controllers();
    const keys = [...Array(controllers.get_n_items()).keys()].map(index => controllers.get_item(index))
        .find(controller => controller instanceof Gtk.EventControllerKey && controller.propagation_phase === Gtk.PropagationPhase.CAPTURE);
    const handled = keys.emit('key-pressed', key, 0, state);
    flush();
    return handled;
};
const value = key => settings.get_strv(key).join();
const [TERMINAL, CLIPBOARD, SEARCH] = ['Terminal déroulant', 'Historique du presse-papiers', 'Recherche rapide'];

check(feature(TERMINAL).title === `${TERMINAL} — Super+T` && shown(TERMINAL) === '<Super>t', 'une fonction montre son raccourci');
check(!undo(TERMINAL).sensitive, 'rien à réinitialiser au départ');
settings.set_boolean('enable-spotlight', false);
flush();
check(!row(SEARCH).sensitive, 'le raccourci d’une fonction éteinte est grisé');

open(TERMINAL);
check(dialog() !== undefined && !refusal().visible, 'un clic demande les nouvelles touches');
check(!press(Gdk.KEY_Super_L, 0) && !press(Gdk.KEY_a, SHIFT) && !press(Gdk.KEY_Escape, 0) && value('drop-terminal') === '<Super>t',
    'une touche seule ou avec Maj ne suffit pas');
press(Gdk.KEY_v, SUPER);
check(refusal().visible && refusal().label.includes(CLIPBOARD), `un raccourci de g-os est refusé (${refusal().label})`);
press(Gdk.KEY_F4, ALT);
check(refusal().label.includes('GNOME') && value('drop-terminal') === '<Super>t', `un raccourci de GNOME est refusé (${refusal().label})`);
press(Gdk.KEY_T, CTRL | SHIFT | SUPER);
check(closed() && value('drop-terminal') === '<Shift><Control><Super>t', `un raccourci libre est gardé (${value('drop-terminal')})`);
check(feature(TERMINAL).title.includes('Ctrl') && shown(TERMINAL) === value('drop-terminal'), `la page le montre (${feature(TERMINAL).title})`);
undo(TERMINAL).emit('clicked');
flush();
check(value('drop-terminal') === '<Super>t' && !undo(TERMINAL).sensitive, 'réinitialiser rend le raccourci par défaut');

open(TERMINAL);
press(Gdk.KEY_F12, 0);
check(closed() && value('drop-terminal') === 'F12', 'une touche de fonction peut servir seule');

open(CLIPBOARD);
descendants(dialog()).find(child => child instanceof Gtk.Button && child.label === 'Aucun raccourci').emit('clicked');
check(closed() && value('clipboard-history') === '' && feature(CLIPBOARD).title === CLIPBOARD, 'une fonction peut n’avoir aucun raccourci');
open(CLIPBOARD);
press(Gdk.KEY_v, SUPER);
check(closed() && value('clipboard-history') === '<Super>v', 'l’historique peut reprendre Super+V à GNOME');

for (let tries = 0; tries < 100 && window.visible; tries++) {
    window.close();
    GLib.usleep(20000);
    flush();
}
check(!window.visible, 'la fenêtre se ferme');
System.exit(failures > 0 ? 1 : 0);
