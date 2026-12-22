// GTK smoke test of the preferences templates: `npm run test:gtk` (needs gjs, GTK 4, libadwaita and xvfb-run).
// It builds the real windows from the staged extension (stage-prefs.mjs) with an in-memory GSettings backend.
import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import System from 'system';

const extension = GLib.build_filenamev([GLib.get_current_dir(), 'build', 'gtk-test']);
const {fillPreferences} = await import(`file://${extension}/prefs/services/window.js`);
const {editAppFolder} = await import(`file://${extension}/prefs/services/app-folders.js`);
const {openWidgetManager} = await import(`file://${extension}/prefs/services/manager-dialog.js`);
const {editFolderViewOptions} = await import(`file://${extension}/prefs/services/folder-options.js`);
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
const rows = widget => descendants(widget).filter(child => child instanceof Adw.PreferencesRow);
const row = (widget, title) => rows(widget).find(child => child.title === title);
const flush = () => {
    while (GLib.MainContext.default().iteration(false)) {}
};

Adw.init();
const changes = [];
settings.connect('changed', (_settings, key) => changes.push(key));
const window = new Adw.PreferencesWindow();
const model = fillPreferences(window, settings, extension, () => {});
window.present();
flush();
check(changes.length === 0, `construire les pages n’écrit aucun réglage (${changes.join(', ')})`);

const pages = descendants(window).filter(child => child instanceof Adw.PreferencesPage && child.name);
check(pages.length === 6, `6 pages (${pages.map(page => page.name).join(', ')})`);
const [dock, panel, , , folders] = pages;
check(rows(dock).length > 40, `page Dock : ${rows(dock).length} lignes`);
check(rows(panel).length > 40, `page Barre : ${rows(panel).length} lignes`);

const iconSize = row(dock, 'Taille des icônes (px)');
check(iconSize?.value === settings.get_int('icon-size'), 'la taille des icônes suit le réglage');
settings.set_int('icon-size', 40);
flush();
check(iconSize.value === 40, 'un réglage modifié met la ligne à jour');
iconSize.value = 52;
flush();
check(settings.get_int('icon-size') === 52, 'la ligne écrit le réglage');

const blurRadius = row(dock, 'Intensité du flou du Dock');
settings.set_boolean('dock-blur', false);
flush();
check(blurRadius.sensitive === false, 'le rayon du flou est grisé sans flou');
settings.set_boolean('dock-blur', true);
flush();
check(blurRadius.sensitive === true, 'le rayon du flou est actif avec le flou');

const details = row(dock, 'Afficher les réglages détaillés');
const padding = row(dock, 'Marge des icônes (px)');
details.active = false;
flush();
check(padding.get_mapped() === false && row(panel, 'Afficher les réglages détaillés').active === false,
    'masquer les détails cache les lignes avancées et synchronise les pages');
details.active = true;
flush();

const collapsible = () => rows(panel).filter(child => child.get_ancestor(Adw.PreferencesGroup)?.title === 'Icônes repliables').length;
const before = collapsible();
settings.set_value('panel-collapse-detected', new GLib.Variant('a{ss}', {'tray-test': 'Élément de test'}));
flush();
check(collapsible() === before + 1, `@for ajoute une ligne repliable (${before} puis ${collapsible()})`);
check(row(panel, 'Aucune application en arrière-plan détectée') !== undefined, '@empty sans application en arrière-plan');
settings.set_value('background-apps-detected', new GLib.Variant('a{ss}', {'org.example.App': 'Exemple'}));
flush();
check(row(panel, 'Exemple') !== undefined && row(panel, 'Aucune application en arrière-plan détectée') === undefined,
    'une application détectée remplace la ligne vide');
check(changes.every(key => !key.startsWith('background-app-icon')), 'afficher le sélecteur d’icône n’écrit rien');

settings.set_strv('dock-folders', ['file:///tmp', 'file:///home']);
flush();
check(row(folders, 'tmp') !== undefined && row(folders, 'home') !== undefined, 'les dossiers du Dock sont listés');
const order = rows(folders).map(child => child.title);
check(order.indexOf('home') < order.indexOf('Ajouter un dossier'), 'la ligne « Ajouter un dossier » reste après la liste');

const wide = rows(window).map(child => [child.title, child.measure(Gtk.Orientation.HORIZONTAL, -1)[0]])
    .filter(([, width]) => width > 700);
check(wide.length === 0, `aucune ligne plus large que 700 px (${wide.map(([title, width]) => `${title} : ${width}`).join(', ')})`);

const launcher = row(dock, 'Icône des applications du Dock');
check(launcher && descendants(launcher).some(child => child instanceof Gtk.MenuButton) && launcher.get_first_child() !== null
    && descendants(launcher).some(child => child instanceof Gtk.Label && child.label === 'Icône des applications du Dock'),
    'les boutons d’une ligne sont des suffixes (le titre reste affiché)');
const advanced = row(dock, 'Réglages avancés — Apparence du Dock');
check(rows(advanced).every(child => child.get_parent() instanceof Gtk.ListBox), 'les lignes avancées sont dans la liste de l’expander');

// The three pickers: the button writes the value, the undo button puts the default back.
const undo = parent => descendants(parent).find(child => child instanceof Gtk.Button && child.icon_name === 'edit-undo-symbolic');
const picker = (parent, property) => descendants(parent).find(child => child.constructor.find_property?.(property));
settings.set_boolean('panel-show-border', true);
flush();
const borderColor = row(panel, 'Couleur de la bordure de la barre');
const red = new Gdk.RGBA();
red.parse('#ff000080');
check(borderColor.sensitive && !undo(borderColor).sensitive, 'la couleur par défaut n’a rien à réinitialiser');
picker(borderColor, 'rgba').rgba = red;
flush();
check(settings.get_string('panel-border-color') === '#ff000080', `choisir une couleur l’écrit (${settings.get_string('panel-border-color')})`);
picker(borderColor, 'rgba').emit('clicked');
flush();
const colorDialog = descendants(window).find(child => child instanceof Adw.Dialog && child.title === 'Choisir la couleur');
const [, colorHeight] = colorDialog.child.measure(Gtk.Orientation.VERTICAL, -1);
const [colorWidth] = colorDialog.child.measure(Gtk.Orientation.HORIZONTAL, -1);
check(!descendants(colorDialog.child).some(child => child instanceof Gtk.ScrolledWindow) && colorWidth <= 680 && colorHeight <= 540,
    `le choix de la couleur tient sans défilement (${colorWidth} × ${colorHeight})`);
descendants(colorDialog).find(child => child instanceof Gtk.Button && child.tooltip_text === '#3584e4').emit('clicked');
descendants(colorDialog).find(child => child instanceof Gtk.Button && child.label === 'Sélectionner').emit('clicked');
flush();
check(settings.get_string('panel-border-color') === '#3584e480', `le nuancier garde la transparence (${settings.get_string('panel-border-color')})`);
undo(borderColor).emit('clicked');
flush();
check(settings.get_string('panel-border-color') === '', 'réinitialiser la couleur rend celle du thème');
settings.set_boolean('panel-show-border', false);
flush();
check(!borderColor.sensitive, 'la couleur de la bordure est grisée sans bordure');

const barFont = row(panel, 'Police de la barre');
const fontPicker = picker(barFont, 'family');
const fontMenu = descendants(fontPicker).find(child => child instanceof Gtk.MenuButton);
fontMenu.popup();
flush();
const fontList = descendants(fontMenu.popover).find(child => child instanceof Gtk.ListView);
const samples = descendants(fontList).filter(child => child instanceof Gtk.Label && child.use_markup);
const families = fontList.model.get_n_items();
check(families > 1 && samples.length > 1 && samples.every(label => label.label.includes('font_family=')),
    `chaque police a son aperçu (${samples.length} affichées sur ${families})`);
const family = fontList.model.get_item(1).get_string();
fontList.emit('activate', 1);
flush();
check(settings.get_string('panel-font') === family && fontPicker.family === family, `choisir une police écrit sa famille (${settings.get_string('panel-font')})`);
settings.set_string('panel-font', fontList.model.get_item(families - 1).get_string());
fontMenu.popup();
for (let tries = 0; tries < 100 && fontList.vadjustment.value === 0; tries++) {
    GLib.usleep(20000);
    flush();
}
check(fontList.model.selected === families - 1 && fontList.vadjustment.value > 0, 'la liste s’ouvre sur la police choisie');
fontMenu.popdown();
undo(barFont).emit('clicked');
flush();
check(settings.get_string('panel-font') === '', 'réinitialiser la police rend celle du thème');

const iconPicker = picker(launcher, 'selected');
iconPicker.selected = 1;
flush();
const chosen = iconPicker.model.get_string(1);
check(settings.get_string('dock-launcher-icon-name') === chosen && iconPicker.gicon.to_string() === chosen, `choisir une icône l’écrit et l’affiche (${chosen})`);
undo(launcher).emit('clicked');
flush();
check(iconPicker.selected === 0 && !undo(launcher).sensitive, 'réinitialiser l’icône rend le logo GNOME');
check([row(panel, 'Icône de la topbar'), row(panel, 'Exemple')].every(line => picker(line, 'selected') && undo(line)),
    'la barre et les applications en arrière-plan ont le même sélecteur d’icône');

const dialogs = () => descendants(window).filter(child => child instanceof Adw.AlertDialog);
editAppFolder(model, null);
flush();
const folderDialog = dialogs()[0];
check(folderDialog !== undefined && row(folderDialog, 'Nom du dossier')?.text === 'Applications', 'le dialogue de dossier d’applications s’ouvre');
const folderIcon = row(folderDialog, 'Icône du dossier');
picker(folderIcon, 'selected').selected = 0;
flush();
const folderIconName = picker(folderIcon, 'selected').model.get_string(0);
check(picker(folderIcon, 'selected').gicon.to_string() === folderIconName && undo(folderIcon).sensitive, `un dossier accepte une icône du thème (${folderIconName})`);
folderDialog?.close();
flush();
editFolderViewOptions(model, 'folder:file:///tmp', 'tmp', true, []);
flush();
const optionsDialog = dialogs().find(dialog => dialog.heading.startsWith('Options'));
check(optionsDialog !== undefined && rows(optionsDialog).length === 12, `le dialogue d’options liste ${optionsDialog ? rows(optionsDialog).length : 0} options`);
const textSize = optionsDialog && row(optionsDialog, 'Taille du texte (px)');
if (textSize) {
    textSize.value = 20;
    flush();
    optionsDialog.emit('response', 'save');
    flush();
    const stored = settings.get_value('dock-view-options').recursiveUnpack();
    check(stored['folder:file:///tmp:pile']?.['text-size'] === 20, 'enregistrer les options écrit la valeur du dossier');
}
optionsDialog?.close();
flush();

settings.set_string('widget-monitors', JSON.stringify([{id: 'DP-1', name: 'Écran', width: 1920, height: 1080}]));
const manager = openWidgetManager(model, 'desktop', 'DP-1');
flush();
const catalog = rows(manager).filter(child => child.get_ancestor(Adw.PreferencesGroup)?.title === 'Catalogue');
check(catalog.length >= 10, `le catalogue liste ${catalog.length} widgets`);
const clock = catalog.find(child => child.title === 'Horloge');
const addButton = clock && descendants(clock).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Ajouter Horloge');
addButton?.emit('clicked');
flush();
const placed = rows(manager).filter(child => child.get_ancestor(Adw.PreferencesGroup)?.title === 'Widgets sur cet écran');
check(placed.length === 1 && placed[0].title === 'Horloge', 'ajouter un widget l’affiche sur l’écran choisi');
const configure = placed[0] && descendants(placed[0]).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Configurer ce widget');
configure?.emit('clicked');
flush();
const editor = descendants(window).find(child => child instanceof Adw.Dialog && child.title === 'Horloge');
check(editor !== undefined && row(editor, 'Colonne') !== undefined && row(editor, 'Afficher la date') !== undefined,
    'le dialogue d’un widget montre sa position et sa configuration');
const group = title => descendants(editor).find(child => child instanceof Adw.PreferencesGroup && child.title === title);
const box = title => group(title).compute_bounds(editor)[1];
check(box('Apparence').get_y() >= box('Configuration du widget').get_y() + box('Configuration du widget').get_height()
    && box('Apparence').get_width() > 400, 'la section Apparence est sous la configuration, sur toute la largeur');
const lockRow = editor && row(editor, 'Verrouiller le placement');
if (lockRow) {
    lockRow.active = true;
    descendants(editor).find(child => child instanceof Gtk.Button && child.label === 'Enregistrer').emit('clicked');
    flush();
    check(JSON.parse(settings.get_string('widget-instances'))[0]?.locked === true, 'enregistrer le widget écrit l’instance');
}
// reClock has fields of each kind.
const reclock = catalog.find(child => child.title === 'Horloge reClock');
descendants(reclock).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Ajouter Horloge reClock').emit('clicked');
flush();
const reclockRow = rows(manager).find(child => child.title === 'Horloge reClock' && child.get_ancestor(Adw.PreferencesGroup)?.title === 'Widgets sur cet écran');
descendants(reclockRow).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Configurer ce widget').emit('clicked');
flush();
const reclockEditor = descendants(window).find(child => child instanceof Adw.Dialog && child.title === 'Horloge reClock');
const [dayColor, dayFont] = [row(reclockEditor, 'Jour : couleur'), row(reclockEditor, 'Jour : police')];
const saved = () => JSON.parse(settings.get_string('widget-instances')).find(instance => instance.widget === 'reclock').config;
picker(dayColor, 'rgba').rgba = red;
picker(dayFont, 'family').family = 'Cantarell';
flush();
check(undo(dayColor).sensitive && undo(dayFont).sensitive, 'un widget a les mêmes sélecteurs de couleur et de police');
undo(dayColor).emit('clicked');
flush();
check(!undo(dayColor).sensitive, 'réinitialiser une couleur de widget rend sa valeur par défaut');
descendants(reclockEditor).find(child => child instanceof Gtk.Button && child.label === 'Enregistrer').emit('clicked');
flush();
check(saved()['day-font'] === 'Cantarell', `la police du widget est enregistrée (${saved()['day-font']})`);
// The common dialog: "Annuler" closes without saving, "Terminé" closes the manager, which has a tool instead of "Annuler".
const isOpen = title => descendants(window).some(child => child instanceof Adw.Dialog && child.title === title);
const closes = title => {
    for (let tries = 0; tries < 100 && isOpen(title); tries++) {
        GLib.usleep(20000);
        flush();
    }
    return !isOpen(title);
};
const button = (parent, label) => descendants(parent).find(child => child instanceof Gtk.Button && child.label === label);
check(closes('Horloge reClock'), 'enregistrer ferme le dialogue du widget');
const beforeCancel = settings.get_string('widget-instances');
descendants(rows(manager).find(child => child.title === 'Horloge')).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Configurer ce widget').emit('clicked');
flush();
const cancelled = descendants(window).find(child => child instanceof Adw.Dialog && child.title === 'Horloge');
row(cancelled, 'Verrouiller le placement').active = false;
button(cancelled, 'Annuler').emit('clicked');
check(closes('Horloge') && settings.get_string('widget-instances') === beforeCancel, 'annuler ferme le dialogue du widget sans enregistrer');
const importButton = descendants(manager).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Importer un dossier de widget');
const x = widget => widget.compute_bounds(manager)[1].get_x();
check(importButton && !button(manager, 'Annuler') && x(importButton) < x(button(manager, 'Terminé')), 'le gestionnaire a son bouton d’import à gauche');
button(manager, 'Terminé').emit('clicked');
check(closes('Widgets du bureau'), 'terminer ferme le gestionnaire');

window.close();
flush();
System.exit(failures > 0 ? 1 : 0);
