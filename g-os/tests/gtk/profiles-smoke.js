// GTK smoke test of the profiles: `npm run test:gtk` (needs gjs, GTK 4, libadwaita and xvfb-run).
// The real preferences window, with an in-memory GSettings backend and the profiles in a temporary folder.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import System from 'system';

const extension = GLib.build_filenamev([GLib.get_current_dir(), 'build', 'gtk-test']);
const {fillPreferences} = await import(`file://${extension}/prefs/services/window.js`);
const {ProfileStore} = await import(`file://${extension}/core/services/profile-store.js`);
const {importFile} = await import(`file://${extension}/prefs/services/profiles.js`);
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
    for (let i = 0; i < 200 && GLib.MainContext.default().iteration(false); i++) {}
};

Adw.init();
const folder = GLib.dir_make_tmp('g-os-profiles-XXXXXX');
const directory = `${folder}/profiles`;
const store = new ProfileStore(directory);
const window = new Adw.PreferencesWindow();
const model = fillPreferences(window, settings, extension, store);
window.present();
flush();
const page = descendants(window).find(child => child instanceof Adw.PreferencesPage && child.name === 'profiles-page');
const row = title => descendants(page).find(child => child instanceof Adw.PreferencesRow && child.title === title);
const button = (parent, label) => descendants(parent).find(child => child instanceof Gtk.Button && child.label === label);
const lastButton = label => descendants(window).filter(child => child instanceof Gtk.Button && child.label === label && child.get_mapped()).at(-1);
/** Clicks "Annuler" in the message, once the previous message has left. */
const undo = title => {
    const shown = () => descendants(window).some(child => child instanceof Gtk.Label && child.label === title && child.get_mapped());
    for (let tries = 0; tries < 100 && !shown(); tries++) {
        GLib.usleep(20000);
        flush();
    }
    check(shown(), `le message s’affiche : ${title}`);
    lastButton('Annuler')?.emit('clicked');
    flush();
};
const names = () => store.list().map(({name}) => name).join();
check(row('Aucun profil') !== undefined && !Gio.File.new_for_path(directory).query_exists(null), 'sans profil, rien n’est créé');

/** Fills the name dialog and accepts it. */
const answer = (name, accept) => {
    flush();
    const dialog = window.visible_dialog;
    const entry = descendants(dialog).find(child => child instanceof Adw.EntryRow);
    entry.text = name;
    flush();
    const allowed = dialog.get_response_enabled('accept');
    dialog.emit('response', accept && allowed ? 'accept' : 'cancel');
    dialog.force_close();
    flush();
    return allowed;
};
const save = name => {
    row('Enregistrer la configuration actuelle…').emit('activated');
    return answer(name, true);
};

const note = [{id: 'n', widget: 'notes', target: 'desktop', monitor: 'DP-1', column: 1, row: 1, columns: 6, rows: 5, enabled: true, config: {}}];
settings.set_int('icon-size', 44);
settings.set_strv('dock-item-order', ['un', 'l’autre']);
settings.set_string('widget-instances', JSON.stringify(note));
settings.set_string('widget-state', JSON.stringify({n: {text: 'première'}, gone: {text: 'x'}}));
settings.set_string('widget-monitors', '[{"id":"DP-1"}]');
check(!save('  '), 'un nom vide est refusé');
check(save('Travail & <maison>') && names() === 'Travail & <maison>', 'la configuration est enregistrée');
check(row('Travail & <maison>')?.subtitle === 'Configuration actuelle', 'son nom s’affiche tel quel, et elle est l’actuelle');
check(!save('Travail & <maison>'), 'un nom déjà pris est refusé');
const [work] = store.list();
check(!('widget-monitors' in work.settings) && !work.settings['widget-state'].includes('gone'), 'ce qui dépend de la session n’y est pas');

settings.set_int('icon-size', 64);
settings.set_int('panel-height', 40);
settings.set_string('widget-instances', '[]');
settings.set_string('widget-state', '{}');
flush();
check(row('Travail & <maison>').subtitle === '', 'après un changement, le profil n’est plus l’actuel');
save('Grand');
settings.set_string('widget-state', JSON.stringify({other: {text: 'depuis'}}));
button(row('Travail & <maison>'), 'Appliquer').emit('clicked');
flush();
check(settings.get_int('icon-size') === 44 && settings.get_strv('dock-item-order')[1] === 'l’autre', 'appliquer rend les réglages');
check(settings.get_user_value('panel-height') === null, 'ce que le profil n’a pas revient par défaut');
check(settings.get_string('widget-monitors') === '[{"id":"DP-1"}]', 'les écrans de la session restent');
const state = JSON.parse(settings.get_string('widget-state'));
check(settings.get_string('widget-instances') === JSON.stringify(note) && state.n.text === 'première' && state.other.text === 'depuis', 'les widgets reviennent avec leur texte, sans perdre celui d’après');
undo('Profil appliqué : Travail & <maison>');
check(settings.get_int('icon-size') === 64 && settings.get_int('panel-height') === 40, 'annuler rend la configuration d’avant');

const act = (title, label) => {
    const more = descendants(row(title)).find(child => child instanceof Gtk.MenuButton);
    more.popup();
    flush();
    for (let section = 0; section < more.menu_model.get_n_items(); section++) {
        const items = more.menu_model.get_item_link(section, 'section');
        for (let index = 0; index < items.get_n_items(); index++) {
            if (items.get_item_attribute_value(index, 'label', null).unpack() === label)
                more.popover.activate_action(items.get_item_attribute_value(index, 'action', null).unpack(), null);
        }
    }
    flush();
};
settings.set_int('icon-size', 56);
act('Grand', 'Remplacer par la configuration actuelle');
check(store.list()[0].settings['icon-size'] === '56' && row('Grand').subtitle === 'Configuration actuelle', 'un profil est remplacé par la configuration actuelle');
act('Grand', 'Renommer…');
check(answer('Très grand', true) && names() === 'Travail & <maison>,Très grand', 'un profil est renommé');
act('Très grand', 'Supprimer');
check(names() === 'Travail & <maison>' && row('Très grand') === undefined, 'un profil est supprimé');
undo('Profil supprimé : Très grand');
check(names() === 'Travail & <maison>,Très grand' && row('Très grand') !== undefined, 'annuler rend le profil supprimé');

const backup = Gio.File.new_for_path(`${folder}/export.json`);
store.export(model.profiles.snapshot('Très grand'), backup);
const before = settings.get_int('icon-size');
importFile(model, backup);
flush();
check(names() === 'Travail & <maison>,Très grand,Très grand (2)' && settings.get_int('icon-size') === before, 'une sauvegarde importée s’ajoute, sans rien changer');
GLib.file_set_contents(`${directory}/abime.json`, 'pas du JSON');
GLib.file_set_contents(`${folder}/faux.json`, '{"app":"autre"}');
importFile(model, Gio.File.new_for_path(`${folder}/faux.json`));
flush();
check(store.list().length === 3, 'un fichier étranger ou abîmé est refusé');
const ignored = model.profiles.apply({name: '', settings: {'icon-size': '99999', 'panel-height': 'abc', inconnue: '1', 'show-dock': 'false'}});
check(ignored === 3 && settings.get_int('icon-size') === before && !settings.get_boolean('show-dock'), `les valeurs refusées sont laissées de côté (${ignored})`);

for (let tries = 0; tries < 100 && window.visible; tries++) {
    window.close();
    GLib.usleep(20000);
    flush();
}
for (const {id} of store.list()) store.remove({id});
for (const path of [`${directory}/abime.json`, `${folder}/faux.json`, `${folder}/export.json`, directory, folder]) Gio.File.new_for_path(path).delete(null);
System.exit(failures > 0 ? 1 : 0);
