// GTK smoke test of the shortcuts widget: the list of its options, what is added, changed, moved and removed.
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
const wait = milliseconds => {
    const loop = GLib.MainLoop.new(null, false);
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, milliseconds, () => { loop.quit(); return GLib.SOURCE_REMOVE; });
    loop.run();
};
const saved = () => JSON.parse(JSON.parse(settings.get_string('widget-instances'))[0].config.launchers);
const targets = () => saved().map(({target}) => target).join();
const launchers = [{kind: 'app', target: 'absente.desktop'}, {kind: 'site', target: 'https://www.gnome.org/apps'}, {kind: 'folder', target: 'file:///tmp'}];

settings.set_string('widget-monitors', JSON.stringify([{id: 'DP-1', name: 'Test', width: 1920, height: 1080, workArea: {x: 0, y: 0, width: 1920, height: 1080}}]));
settings.set_string('widget-instances', JSON.stringify([{id: '00000000-0000-4000-8000-000000000001', widget: 'shortcuts', target: 'desktop',
    monitor: 'DP-1', column: 0, row: 0, columns: 10, rows: 4, locked: false, foreground: false, enabled: true, dockSize: 0, config: {launchers: JSON.stringify(launchers)}}]));

Adw.init();
const window = new Adw.PreferencesWindow({default_width: 1100, default_height: 1100});
fillPreferences(window, settings, extension);
window.present();
wait(400);
const everything = () => Gtk.Window.list_toplevels().flatMap(top => [top, ...descendants(top)]);
const button = label => everything().findLast(child => child instanceof Gtk.Button && child.label === label && child.get_mapped());
const press = label => {
    button(label).emit('clicked');
    wait(400);
};
const edit = () => {
    descendants(window).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Configurer ce widget').emit('clicked');
    wait(500);
};
const list = () => everything().findLast(child => child instanceof Adw.ExpanderRow && child.title === 'Raccourcis' && child.get_mapped());
const rows = () => descendants(list()).filter(child => child instanceof Adw.ActionRow && descendants(child).some(({tooltip_text}) => tooltip_text === 'Placer avant'));
const names = () => rows().map(({title}) => title).join();
const act = (index, tooltip) => {
    descendants(rows()[index]).find(child => child instanceof Gtk.Button && child.tooltip_text === tooltip).emit('clicked');
    wait(400);
};
const type = (title, text) => {
    everything().findLast(child => child instanceof Adw.EntryRow && child.title === title && child.get_mapped()).text = text;
    wait(100);
};

edit();
check(rows().length === 3 && names().endsWith('gnome.org,tmp'), `une ligne pour chaque raccourci (${names()})`);
check(rows()[0].subtitle === 'Application introuvable', 'une application absente est signalée');
check(list().subtitle === '3 raccourcis', 'leur nombre est indiqué');
check(!descendants(rows()[0]).find(({tooltip_text}) => tooltip_text === 'Placer avant').sensitive, 'le premier ne monte pas');
if (GLib.getenv('LAUNCHERS_PICTURE')) {
    const paintable = new Gtk.WidgetPaintable({widget: list().get_root()});
    const snapshot = new Gtk.Snapshot();
    paintable.snapshot(snapshot, paintable.get_intrinsic_width(), paintable.get_intrinsic_height());
    list().get_root().get_renderer().render_texture(snapshot.to_node(), null).save_to_png(GLib.getenv('LAUNCHERS_PICTURE'));
}
act(2, 'Placer avant');
check(names().endsWith('tmp,gnome.org'), `un raccourci passe avant (${names()})`);
act(0, 'Supprimer ce raccourci');
check(names() === 'tmp,gnome.org', `un raccourci est supprimé (${names()})`);

press('Site');
check(!button('Ajouter').sensitive, 'un site sans adresse ne s’ajoute pas');
type('Adresse', 'deux mots');
check(!button('Ajouter').sensitive, 'ni avec une adresse fausse');
type('Adresse', 'fedoraproject.org');
check(button('Ajouter').sensitive, 'une adresse suffit');
press('Ajouter');
press('Commande');
type('Commande', 'ls -l');
type('Nom (facultatif)', 'Fichiers');
press('Ajouter');
check(names() === 'tmp,gnome.org,fedoraproject.org,Fichiers', `un site et une commande sont ajoutés (${names()})`);
act(1, 'Modifier ce raccourci');
type('Nom (facultatif)', 'GNOME');
press('Enregistrer');
check(names() === 'tmp,GNOME,fedoraproject.org,Fichiers', `un raccourci est renommé (${names()})`);
press('Enregistrer');
check(targets() === 'file:///tmp,https://www.gnome.org/apps,https://fedoraproject.org,ls -l', `la liste est enregistrée (${targets()})`);
check(saved()[1].name === 'GNOME' && saved()[3].name === 'Fichiers', 'avec les noms choisis');
System.exit(failures > 0 ? 1 : 0);
