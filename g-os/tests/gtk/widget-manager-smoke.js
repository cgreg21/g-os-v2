// Interaction test of the widget manager's services: add, reorder, duplicate and remove a widget, with real settings.
// Run by `npm run test:gtk` after tests/gtk/stage-prefs.mjs has staged the extension in build/gtk-test.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import System from 'system';

const extension = GLib.build_filenamev([GLib.get_current_dir(), 'build', 'gtk-test']);
const {WidgetManagerModel} = await import(`file://${extension}/prefs/models/widget-manager-model.js`);
const {widgetFields} = await import(`file://${extension}/widget-system/models/instances.js`);
const {addWidget, duplicateWidget, leaveStack, removeWidget, reorderDockWidget} = await import(`file://${extension}/prefs/services/widget-manager.js`);
const source = Gio.SettingsSchemaSource.new_from_directory(`${extension}/schemas`, Gio.SettingsSchemaSource.get_default(), false);
const settings = new Gio.Settings({settings_schema: source.lookup('org.gnome.shell.extensions.g-os-2', false)});

let failures = 0;
const check = (condition, message) => {
    print(`${condition ? 'ok' : 'ÉCHEC'} - ${message}`);
    if (!condition)
        failures += 1;
};

const monitor = {id: 'DP-1', name: 'Test', width: 1920, height: 1080, workArea: {x: 0, y: 0, width: 1920, height: 1080}};
settings.set_string('widget-monitors', JSON.stringify([monitor]));
settings.set_string('widget-instances', '[]');
settings.set_strv('dock-item-order', []);

const model = new WidgetManagerModel(settings, extension);
const clock = model.entry('clock');
check(clock !== undefined, 'le widget horloge est dans le catalogue');
const bordered = id => widgetFields(model.entry(id).manifest, 'desktop').some(({key}) => key === 'border');
check(bordered('notes') && !bordered('clock'), 'la bordure se retire sur les widgets qui en ont une');
const instances = () => model.instances();

check(addWidget(model, clock, 'desktop', 'DP-1') === true, 'ajouter un widget sur le bureau réussit');
const desktop = instances().find(instance => instance.target === 'desktop');
check(desktop?.monitor === 'DP-1' && desktop.widget === 'clock', 'le widget est placé sur l’écran demandé');
check(desktop.column >= 0 && desktop.row >= 0, 'le widget reste dans la zone de travail');

check(addWidget(model, clock, 'dock', 'DP-1') === true, 'ajouter un widget au Dock réussit');
check(addWidget(model, clock, 'dock', 'DP-1') === true, 'un second widget du Dock réussit');
const docks = () => instances().filter(instance => instance.target === 'dock');
check(docks().length === 2, `le Dock a deux widgets (${docks().length})`);

const [first, second] = docks();
const shown = new Set(docks().map(instance => instance.id));
reorderDockWidget(model, {writable: () => true, s: {'dock-item-order': []}}, shown, first, 1);
check(docks()[0].id === second.id && docks()[1].id === first.id, 'descendre un widget du Dock change l’ordre');
reorderDockWidget(model, {writable: () => true, s: {'dock-item-order': []}}, shown, docks()[1], 1);
check(docks()[1].id === first.id, 'descendre le dernier widget ne fait rien');

const before = instances().length;
check(duplicateWidget(model, desktop) === true, 'dupliquer un widget du bureau réussit');
const copies = instances().filter(instance => instance.widget === 'clock' && instance.target === 'desktop');
check(instances().length === before + 1 && copies.length === 2, 'la copie s’ajoute aux instances');
check(copies[0].id !== copies[1].id, 'la copie a un identifiant propre');
check(copies[1].locked === false && copies[1].enabled === true, 'la copie n’est ni verrouillée ni désactivée');

const apart = instances();
model.write(apart.map(one => one.id === copies[1].id ? {...one, column: desktop.column, row: desktop.row, stack: 's'} : one.id === desktop.id ? {...one, stack: 's'} : one));
leaveStack(model, instances().find(({id}) => id === copies[1].id));
const [kept, out] = [desktop, copies[1]].map(({id}) => instances().find(one => one.id === id));
check(out.stack === undefined && (out.column !== kept.column || out.row !== kept.row), 'un widget retiré de sa pile prend une place libre');
check(kept.column === desktop.column && kept.row === desktop.row, 'celui qui reste ne bouge pas');
model.write(apart);

const all = JSON.stringify(instances());
settings.set_string('widget-state', JSON.stringify({[first.id]: {text: 'note'}}));
const undo = removeWidget(model, first);
check(!instances().some(({id}) => id === first.id) && settings.get_string('widget-state') === '{}', 'supprimer un widget efface aussi ce qu’il gardait');
undo();
undo();
check(JSON.stringify(instances()) === all, 'annuler la suppression rend le widget, une seule fois');
check(JSON.parse(settings.get_string('widget-state'))[first.id]?.text === 'note', 'et ce qu’il gardait');

settings.set_string('widget-monitors', JSON.stringify([{...monitor, width: 1, height: 1, workArea: {x: 0, y: 0, width: 1, height: 1}}]));
check(addWidget(model, clock, 'desktop', 'DP-1') === false, 'un écran sans place libre refuse le widget');

System.exit(failures > 0 ? 1 : 0);
