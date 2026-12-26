// GTK smoke test of the faces of the analog clock: their pictures in the configuration of the widget, and what is saved.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import System from 'system';

// A folder of the user of its own, with a face that was added and one that cannot be read.
const home = GLib.dir_make_tmp('g-os-faces-XXXXXX');
GLib.setenv('XDG_DATA_HOME', `${home}/data`, true);
GLib.setenv('XDG_CACHE_HOME', `${home}/cache`, true);
for (const [id, text] of [['mine', '{"name":"Le mien","slots":{"top":{}}}'], ['wrong', '{']]) {
    GLib.mkdir_with_parents(`${home}/data/g-os-2/faces/${id}`, 0o755);
    GLib.file_set_contents(`${home}/data/g-os-2/faces/${id}/face.json`, text);
}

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
const saved = () => JSON.parse(settings.get_string('widget-instances'))[0].config;

settings.set_string('widget-monitors', JSON.stringify([{id: 'DP-1', name: 'Test', width: 1920, height: 1080, workArea: {x: 0, y: 0, width: 1920, height: 1080}}]));
settings.set_string('widget-instances', JSON.stringify([{id: '00000000-0000-4000-8000-000000000001', widget: 'analog-clock', target: 'desktop',
    monitor: 'DP-1', column: 0, row: 0, columns: 4, rows: 4, locked: false, foreground: false, enabled: true, dockSize: 0, config: {}}]));

Adw.init();
const window = new Adw.PreferencesWindow({default_width: 1100, default_height: 1100});
fillPreferences(window, settings, extension);
window.present();
wait(400);
const edit = () => {
    descendants(window).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Configurer ce widget').emit('clicked');
    wait(500);
    return Gtk.Window.list_toplevels().flatMap(top => [top, ...descendants(top)]).find(child => child instanceof Gtk.FlowBox && child.get_child_at_index(10));
};
/** The faces of the widget; the two of the user come after them. */
const OWN = ['Classique', 'Concentrique', 'Pilote', 'Terrain', 'Plongée', 'Chronographe', 'Épure', 'Anneaux', 'Galets', 'Lune', 'Points', 'Rouge Encre'];
const names = box => Array.from({length: OWN.length + 2}, (_, index) => descendants(box.get_child_at_index(index)).find(child => child instanceof Gtk.Label).label);
const faces = edit();
check(faces !== undefined, 'les cadrans sont montrés en images');
check(names(faces).join() === [...OWN, 'Le mien', 'wrong'].join(), `les cadrans du widget et ceux de l’utilisateur sont nommés (${names(faces).join()})`);
const pictures = descendants(faces).filter(child => child instanceof Gtk.Image);
check(pictures.length === OWN.length + 2 && pictures.slice(0, OWN.length).every(({gicon}) => gicon.get_file().query_exists(null)), 'chaque cadran du widget a son image');
check(pictures.slice(OWN.length).every(({gicon}) => gicon instanceof Gio.ThemedIcon), 'un cadran sans image a une icône');
check(descendants(faces.get_parent()).some(child => child instanceof Gtk.Button && child.visible && child.label.includes('dossier')), 'un bouton ouvre le dossier des cadrans');
check(faces.get_selected_children()[0]?.get_index() === 0, 'celui de l’horloge est choisi');
if (GLib.getenv('FACES_PICTURE')) {
    const paintable = new Gtk.WidgetPaintable({widget: faces.get_root()});
    const [width, height] = [paintable.get_intrinsic_width(), paintable.get_intrinsic_height()];
    const snapshot = new Gtk.Snapshot();
    paintable.snapshot(snapshot, width, height);
    faces.get_root().get_native().get_renderer().render_texture(snapshot.to_node(), null).save_to_png(GLib.getenv('FACES_PICTURE'));
}
const button = label => Gtk.Window.list_toplevels().flatMap(top => [top, ...descendants(top)]).findLast(child => child instanceof Gtk.Button && child.label === label);
faces.select_child(faces.get_child_at_index(4));
faces.emit('child-activated', faces.get_child_at_index(4));
wait(100);
button('Enregistrer').emit('clicked');
wait(300);
check(saved().face === 'diver' && saved().shape === 'round', `le cadran choisi est enregistré (${saved().face})`);
wait(500);
const again = edit();
check(again.get_selected_children()[0]?.get_index() === 4, 'il est retrouvé à l’ouverture suivante');
const places = () => Gtk.Window.list_toplevels().flatMap(top => descendants(top)).filter(child => child instanceof Adw.ComboRow && child.get_mapped()
    && ['En haut', 'À gauche', 'À droite', 'En bas'].includes(child.title)).map(row => row.title).join();
again.select_child(again.get_child_at_index(OWN.length));
again.emit('child-activated', again.get_child_at_index(OWN.length));
wait(200);
check(places() === 'En haut', `un cadran ajouté montre les options de ses seules places (${places()})`);
button('Enregistrer').emit('clicked');
wait(300);
check(saved().face === 'user:mine', `le cadran ajouté est enregistré (${saved().face})`);
GLib.spawn_command_line_sync(`rm -r ${home}`);
System.exit(failures > 0 ? 1 : 0);
