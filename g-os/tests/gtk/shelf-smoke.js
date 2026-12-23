// GTK smoke test of the shelf: its lines, what a drag gives, and what leaves it.
import Adw from 'gi://Adw?version=1';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk?version=4.0';
import System from 'system';

const extension = `file://${GLib.build_filenamev([GLib.get_current_dir(), 'build', 'gtk-test'])}`;
const {createGtkRenderHost, Injector, mountDecoratedComponent} = await import(`${extension}/gef/runtime.js`);
const {ShelfPanel} = await import(`${extension}/shelf/components/shelf-panel.js`);
const {ShelfList} = await import(`${extension}/shelf/models/shelf-list.js`);
const {ShelfDrag} = await import(`${extension}/shelf/window/shelf-drag.js`);
const {createLooks} = await import(`${extension}/shelf/window/shelf-looks.js`);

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
const wait = ms => new Promise(resolve => GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));

Adw.init();
const list = new ShelfList();
const asked = [];
const host = createGtkRenderHost(Gtk, {adw: Adw, components: {ShelfDrag}});
const panel = mountDecoratedComponent(ShelfPanel, new Injector([]), host, {list, look: createLooks(), content: items => {
    asked.push(items.map(({text}) => text).join());
    return Gdk.ContentProvider.new_for_value('x');
}}, {});
const taken = [];
panel.instance.taken.subscribe(items => taken.push(items.map(({text}) => text).join()));
const window = new Gtk.Window({child: panel.view.node, default_width: 280, default_height: 440});
window.present();
const lines = () => descendants(window).filter(child => child instanceof ShelfDrag);
const labels = () => lines().map(line => descendants(line).find(child => child instanceof Gtk.Label).label);
const button = (parent, tooltip) => descendants(parent).find(child => child instanceof Gtk.Button && child.tooltip_text === tooltip);

check(lines().length === 0 && descendants(window).some(child => child instanceof Adw.StatusPage), 'vide, elle dit quoi y déposer');
const icon = Gio.File.new_for_path(`${GLib.get_current_dir()}/tests/gtk/run.sh`);
const picture = Gio.File.new_for_path(GLib.build_filenamev([GLib.get_tmp_dir(), `g-os-etagere-${GLib.uuid_string_random()}.png`]));
Gdk.MemoryTexture.new(2, 2, Gdk.MemoryFormat.R8G8B8A8, new GLib.Bytes(new Uint8Array(16).fill(200)), 8).save_to_png(picture.get_path());
list.addText('Bonjour\n à tous');
list.addFiles([{uri: icon.get_uri(), name: 'run.sh'}]);
await wait(100);
check(labels().join('|') === 'Bonjour à tous|run.sh', `une ligne pour chaque chose (${labels().join('|')})`);
list.addFiles([{uri: picture.get_uri(), name: 'image.png'}]);
await wait(400);
check(labels()[0] === 'Prendre les 2 fichiers', 'plusieurs fichiers se prennent ensemble');
check(descendants(lines()[3]).some(child => child instanceof Gtk.Image && child.paintable), 'une image montre son aperçu');
const nameAt = line => descendants(line).find(child => child instanceof Gtk.Label).compute_bounds(line)[1].get_x();
check(lines().every(line => nameAt(line) === 50), `les noms sont alignés, à distance de l’image (${lines().map(nameAt)})`);
const drag = line => line.content.give();
drag(lines()[0]);
drag(lines()[1]);
check(asked.join('|') === 'run.sh,image.png|Bonjour\n à tous', `un glisser donne ce que dit la ligne (${asked.join('|')})`);
lines()[0].emit('taken');
check(taken.join() === 'run.sh,image.png', 'ce qui est pris est annoncé');
button(lines()[1], 'Retirer de l’étagère').emit('clicked');
await wait(100);
check(list.items().length === 2 && !labels().includes('Bonjour à tous'), 'une ligne se retire');
button(window, 'Vider l’étagère ; les fichiers restent à leur place').emit('clicked');
await wait(100);
check(lines().length === 0 && picture.query_exists(null), 'vider l’étagère laisse les fichiers');
picture.delete(null);
panel.destroy();
System.exit(failures ? 1 : 0);
