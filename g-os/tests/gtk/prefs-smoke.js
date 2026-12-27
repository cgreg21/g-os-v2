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
const {editFolderViewOptions} = await import(`file://${extension}/prefs/services/folder-options.js`);
const source = Gio.SettingsSchemaSource.new_from_directory(`${extension}/schemas`, Gio.SettingsSchemaSource.get_default(), false);
const settings = new Gio.Settings({settings_schema: source.lookup('org.gnome.shell.extensions.g-os-2', false)});

let failures = 0;
const check = (condition, message) => {
    print(`${condition ? 'ok' : 'ÉCHEC'} - ${message}`);
    if (!condition)
        failures += 1;
};
/** Stops at list views: holding their rows from JS would keep them until the garbage collector frees them. */
const descendants = widget => {
    const all = [];
    if (widget instanceof Gtk.ListBase)
        return all;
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
const model = fillPreferences(window, settings, extension);
window.present();
flush();
check(changes.length === 0, `construire les pages n’écrit aucun réglage (${changes.join(', ')})`);

const pages = descendants(window).filter(child => child instanceof Adw.PreferencesPage && child.name);
check(pages.length === 14, `14 sections (${pages.map(page => page.name).join(', ')})`);
const [dock, , dockContent, panel, panelItems, panelIcons, , desktopWidgets, dockWidgets, barWidgets, folders] = pages;

const iconSize = row(dock, 'Taille des icônes (px)');
check(iconSize?.value === settings.get_int('icon-size'), 'la taille des icônes suit le réglage');
settings.set_int('icon-size', 40);
flush();
check(iconSize.value === 40, 'un réglage modifié met la ligne à jour');
iconSize.value = 52;
flush();
check(settings.get_int('icon-size') === 52, 'la ligne écrit le réglage');

const blurRadius = row(dock, 'Intensité du flou');
settings.set_boolean('dock-blur', false);
flush();
check(blurRadius.sensitive === false, 'le rayon du flou est grisé sans flou');
settings.set_boolean('dock-blur', true);
flush();
check(blurRadius.sensitive === true, 'le rayon du flou est actif avec le flou');

const border = row(dock, 'Bordure');
check(border instanceof Adw.ExpanderRow && border.enable_expansion && !border.expanded, 'une fonction active commence repliée');
border.enable_expansion = false;
flush();
check(settings.get_boolean('dock-show-border') === false, 'l’interrupteur d’une fonction écrit son réglage');
border.enable_expansion = true;
flush();
check(settings.get_boolean('dock-show-border') && border.expanded, 'activer une fonction déplie ses options');
check(row(dock, 'Couleur du fond') === undefined, 'la couleur du fond est cachée avec le fond du thème');
settings.set_int('dock-background-mode', 2);
flush();
const titles = rows(dock).map(child => child.title);
check(titles.indexOf('Couleur du fond') === titles.lastIndexOf('Fond') + 1 , 'la couleur du fond suit le fond personnalisé');
const stackRow = row(folders, 'Téléchargements récents');
check(!stackRow.enable_expansion, 'une pile automatique est éteinte par défaut');
stackRow.enable_expansion = true;
flush();
check(settings.get_boolean('dock-smart-downloads') && stackRow.expanded, 'activer une pile écrit son réglage et déplie son affichage');

const collapsible = () => rows(panelIcons).filter(child => child.get_ancestor(Adw.PreferencesGroup)?.title === 'Icônes repliables').length;
const before = collapsible();
settings.set_value('panel-collapse-detected', new GLib.Variant('a{ss}', {'tray-test': 'Élément de test'}));
flush();
check(collapsible() === before + 1, `@for ajoute une ligne repliable (${before} puis ${collapsible()})`);
check(row(panelIcons, 'Aucune application en arrière-plan détectée') !== undefined, '@empty sans application en arrière-plan');
settings.set_value('background-apps-detected', new GLib.Variant('a{ss}', {'org.example.App': 'Exemple'}));
flush();
check(row(panelIcons, 'Exemple') !== undefined && row(panelIcons, 'Aucune application en arrière-plan détectée') === undefined,
    'une application détectée remplace la ligne vide');
check(changes.every(key => !key.startsWith('background-app-icon')), 'afficher le sélecteur d’icône n’écrit rien');

settings.set_strv('dock-folders', ['file:///tmp', 'file:///home']);
flush();
check(row(folders, 'tmp') !== undefined && row(folders, 'home') !== undefined, 'les dossiers du Dock sont listés');
check(row(folders, 'Aucun dossier') === undefined, 'un dossier remplace la ligne vide');

const wide = rows(window).map(child => [child.title, child.measure(Gtk.Orientation.HORIZONTAL, -1)[0]])
    .filter(([, width]) => width > 700);
check(wide.length === 0, `aucune ligne plus large que 700 px (${wide.map(([title, width]) => `${title} : ${width}`).join(', ')})`);

const launcher = row(dockContent, 'Icône du lanceur d’applications');
check(launcher && descendants(launcher).some(child => child instanceof Gtk.MenuButton) && launcher.get_first_child() !== null
    && descendants(launcher).some(child => child instanceof Gtk.Label && child.label === 'Icône du lanceur d’applications'),
    'les boutons d’une ligne sont des suffixes (le titre reste affiché)');
const advanced = row(dock, 'Marges et espacements');
check(rows(advanced).every(child => child.get_parent() instanceof Gtk.ListBox), 'les marges sont dans la liste de l’expander');

// The three pickers: the button writes the value, the undo button puts the default back.
const undo = parent => descendants(parent).find(child => child instanceof Gtk.Button && child.icon_name === 'edit-undo-symbolic');
const menuOf = parent => descendants(parent).find(child => child instanceof Gtk.MenuButton);
const openDialogs = title => descendants(window).filter(child => child instanceof Adw.Dialog && child.title === title);
/** Opens the colour dialog of a row, runs `edit` with it, and accepts. */
const pickColor = (parent, edit) => {
    descendants(parent).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Choisir une couleur').emit('clicked');
    flush();
    const dialog = openDialogs('Choisir la couleur').at(-1);
    edit(dialog, descendants(dialog).find(child => child instanceof Gtk.ColorChooserWidget));
    descendants(dialog).find(child => child instanceof Gtk.Button && child.label === 'Sélectionner').emit('clicked');
    flush();
};
/** The first match, without walking the rows of a list: a row seen by JavaScript lives until the garbage collector runs. */
const first = (widget, test) => {
    for (let child = widget.get_first_child(); child; child = child.get_next_sibling()) {
        const found = test(child) ? child : first(child, test);
        if (found)
            return found;
    }
    return null;
};
/** The list or the grid of a picker, once its popover is open. */
const openList = parent => {
    menuOf(parent).popup();
    flush();
    return first(menuOf(parent).popover, child => child instanceof Gtk.ListView || child instanceof Gtk.GridView);
};
const pickIndex = (parent, index) => {
    openList(parent).emit('activate', index);
    flush();
};
const search = (parent, text) => {
    first(menuOf(parent).popover, child => child instanceof Gtk.SearchEntry).text = text;
    const loop = GLib.MainLoop.new(null, false);
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300, () => { loop.quit(); return GLib.SOURCE_REMOVE; });
    loop.run();
    flush();
};
settings.set_boolean('panel-show-border', true);
flush();
const borderColor = row(panel, 'Couleur de la bordure');
const red = new Gdk.RGBA();
red.parse('#ff000080');
check(borderColor.sensitive && !undo(borderColor).sensitive, 'la couleur par défaut n’a rien à réinitialiser');
pickColor(borderColor, (_dialog, editor) => editor.set_rgba(red));
check(settings.get_string('panel-border-color') === '#ff000080', `choisir une couleur l’écrit (${settings.get_string('panel-border-color')})`);
pickColor(borderColor, (dialog, editor) => {
    const [, colorHeight] = dialog.child.measure(Gtk.Orientation.VERTICAL, -1);
    const [colorWidth] = dialog.child.measure(Gtk.Orientation.HORIZONTAL, -1);
    check(!descendants(dialog.child).some(child => child instanceof Gtk.ScrolledWindow) && colorWidth <= 680 && colorHeight <= 540,
        `le choix de la couleur tient sans défilement (${colorWidth} × ${colorHeight})`);
    check(editor.get_rgba().equal(red), 'le choix part de la couleur du réglage');
    descendants(dialog).find(child => child instanceof Gtk.Button && child.tooltip_text === '#3584e4').emit('clicked');
});
check(settings.get_string('panel-border-color') === '#3584e480', `le nuancier garde la transparence (${settings.get_string('panel-border-color')})`);
undo(borderColor).emit('clicked');
flush();
check(settings.get_string('panel-border-color') === '', 'réinitialiser la couleur rend celle du thème');
settings.set_boolean('panel-show-border', false);
flush();
check(!borderColor.sensitive, 'la couleur de la bordure est grisée sans bordure');

const terminalTheme = row(pages.find(page => page.name === 'tools-page'), 'Thème du terminal');
const themeList = openList(terminalTheme);
check(themeList.model.get_n_items() > 10 && themeList.model.selected === 0, `les thèmes du terminal sont listés (${themeList.model.get_n_items()})`);
pickIndex(terminalTheme, 2);
check(settings.get_string('drop-terminal-theme') === 'dracula'
    && first(menuOf(terminalTheme), child => child instanceof Gtk.Label).label === 'Dracula', 'choisir un thème l’écrit et le montre sur le bouton');
settings.set_boolean('drop-terminal-enabled', false);
flush();
check(!terminalTheme.sensitive, 'le thème est grisé sans terminal');

const barFont = row(panel, 'Police');
const fontMenu = menuOf(barFont);
const fontList = openList(barFont);
check(fontList.get_parent() instanceof Gtk.ScrolledWindow, 'la liste des polices défile elle-même');
const sample = first(fontList, child => child instanceof Gtk.Label && child.use_markup);
const families = fontList.model.get_n_items();
check(families > 1 && sample?.label.includes('font_family='), `une police a son aperçu (${families} polices)`);
const names = window.get_pango_context().list_families().map(family => family.get_name()).sort((first, second) => first.localeCompare(second));
search(barFont, names[1].toUpperCase());
const found = fontList.model.get_n_items();
check(found >= 1 && found < families, `la recherche réduit la liste (${found} sur ${families})`);
fontMenu.popdown();
flush();
pickIndex(barFont, 1);
check(settings.get_string('panel-font') === names[1] && fontMenu.child.label.includes(names[1]), `choisir une police écrit sa famille (${settings.get_string('panel-font')})`);
settings.set_string('panel-font', names.at(-1));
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

const buttonIcon = parent => menuOf(parent).child.gicon.to_string();
const logo = buttonIcon(launcher);
pickIndex(launcher, 1);
const chosen = settings.get_string('dock-launcher-icon-name');
check(chosen !== '' && buttonIcon(launcher) === chosen, `choisir une icône l’écrit et l’affiche (${chosen})`);
undo(launcher).emit('clicked');
flush();
check(buttonIcon(launcher) === logo && !undo(launcher).sensitive, 'réinitialiser l’icône rend le logo GNOME');
check([row(panelItems, 'Icône du lanceur d’applications'), row(panelIcons, 'Exemple')].every(line => menuOf(line) && undo(line)),
    'la barre et les applications en arrière-plan ont le même sélecteur d’icône');

const dialogs = () => descendants(window).filter(child => child instanceof Adw.AlertDialog);
editAppFolder(model, null);
flush();
const folderDialog = dialogs()[0];
check(folderDialog !== undefined && row(folderDialog, 'Nom du dossier')?.text === 'Applications', 'le dialogue de dossier d’applications s’ouvre');
const folderIcon = row(folderDialog, 'Icône du dossier');
const folderDefault = buttonIcon(folderIcon);
pickIndex(folderIcon, 0);
const folderIconName = buttonIcon(folderIcon);
check(folderIconName !== folderDefault && undo(folderIcon).sensitive, `un dossier accepte une icône du thème (${folderIconName})`);
folderDialog?.close();
flush();
editFolderViewOptions(model, 'folder:file:///tmp', 'tmp', true, []);
flush();
const optionsDialog = dialogs().find(dialog => dialog.heading.startsWith('Options'));
check(optionsDialog !== undefined && rows(optionsDialog).length === 8, `le dialogue d’options liste ${optionsDialog ? rows(optionsDialog).length : 0} options`);
const textSize = optionsDialog && row(optionsDialog, 'Taille du texte (px)');
if (textSize) {
    textSize.value = 20;
    flush();
    optionsDialog.emit('response', 'save');
    flush();
    const stored = settings.get_value('dock-view-options').recursiveUnpack();
    check(stored['folder:file:///tmp:grille']?.['text-size'] === 20, 'enregistrer les options écrit la valeur du dossier');
}
optionsDialog?.close();
flush();

settings.set_string('widget-monitors', JSON.stringify([{id: 'DP-1', name: 'Écran', width: 1920, height: 1080}]));
model.showWidgets('desktop', 'DP-1');
flush();
check(desktopWidgets.get_mapped(), 'les widgets du bureau s’affichent dans leur section');
const isPlaced = child => child instanceof Adw.ActionRow && child.get_ancestor(Adw.PreferencesGroup)?.title === 'Sur le bureau';
const emptyRows = rows(desktopWidgets).filter(isPlaced).map(child => child.title).join();
check(emptyRows === 'Aucun widget', `un écran vide le dit (${emptyRows})`);
row(desktopWidgets, 'Ajouter un widget…').emit('activated');
flush();
const adder = descendants(window).find(child => child instanceof Adw.Dialog && child.title === 'Ajouter un widget');
const catalog = rows(adder);
check(catalog.length >= 10, `le catalogue liste ${catalog.length} widgets`);
const clock = catalog.find(child => child.title === 'Horloge');
const addButton = clock && descendants(clock).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Ajouter Horloge');
addButton?.emit('clicked');
flush();
const placed = rows(desktopWidgets).filter(isPlaced);
check(placed.length === 1 && placed[0].title === 'Horloge', 'ajouter un widget l’affiche sur l’écran choisi');
const configure = placed[0] && descendants(placed[0]).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Configurer ce widget');
configure?.emit('clicked');
flush();
const editor = descendants(window).find(child => child instanceof Adw.Dialog && child.title === 'Horloge');
check(editor !== undefined && row(editor, 'Colonne') !== undefined && row(editor, 'Date') !== undefined,
    'le dialogue d’un widget montre sa position et sa configuration');
const tabs = parent => {
    const {pages: shown} = descendants(parent).find(child => child instanceof Adw.ViewStack);
    return Array.from({length: shown.get_n_items()}, (_page, index) => shown.get_item(index).title).join();
};
check(tabs(editor) === 'Contenu,Apparence,Placement', `les fenêtres ont des onglets (${tabs(editor)})`);
const groups = new Set(catalog.map(child => child.get_ancestor(Adw.PreferencesGroup).title));
check(groups.has('Horloges') && groups.has('Système') && !groups.has('Autres'), `le catalogue est rangé (${[...groups].join(', ')})`);
check(row(editor, 'Format de l\'heure').model.get_string(0) === 'Comme le système', 'un choix a son texte');
check(row(editor, 'Couleur du fond') === undefined, 'la couleur du fond est cachée avec le fond du thème');
row(editor, 'Fond').selected = 2;
flush();
check(row(editor, 'Couleur du fond') !== undefined, 'le fond personnalisé montre sa couleur');
const lockRow = editor && row(editor, 'Verrouiller');
if (lockRow) {
    lockRow.active = true;
    descendants(editor).find(child => child instanceof Gtk.Button && child.label === 'Enregistrer').emit('clicked');
    flush();
    const [written] = JSON.parse(settings.get_string('widget-instances'));
    check(written?.locked === true && written.config['background-style'] === 'custom' && written.config['show-date'] === true, 'enregistrer le widget écrit l’instance');
}
// reClock has fields of each kind.
descendants(catalog.find(child => child.title === 'Horloge reClock')).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Ajouter Horloge reClock').emit('clicked');
flush();
const reclockRow = rows(desktopWidgets).find(child => child.title === 'Horloge reClock' && isPlaced(child));
descendants(reclockRow).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Configurer ce widget').emit('clicked');
flush();
const reclockEditor = descendants(window).find(child => child instanceof Adw.Dialog && child.title === 'Horloge reClock');
const blocks = () => rows(reclockEditor).filter(child => child instanceof Adw.ExpanderRow && child.get_ancestor(Adw.PreferencesGroup).title === 'Textes');
const day = blocks()[0];
check(blocks().map(child => child.title).join() === 'Jour,Date,Heure' && !day.show_enable_switch, 'les textes affichés ont chacun leur bloc');
const colorShown = choice => (row(reclockEditor, 'Couleurs des textes et des icônes').selected = choice, flush(), row(day, 'Couleur') !== undefined);
check(!colorShown(2) && colorShown(0), 'une couleur ne se choisit que si elle ne suit pas le fond d’écran');
const [dayColor, dayFont] = [row(day, 'Couleur'), row(day, 'Police')];
const zone = rows(reclockEditor).find(child => child instanceof Adw.ExpanderRow && child.title === 'Fuseau secondaire');
check(zone.show_enable_switch && !zone.enable_expansion && !zone.expanded, 'le fuseau secondaire est éteint et replié');
zone.enable_expansion = true;
flush();
check(zone.expanded && blocks().length === 4, 'l’activer déplie ses options et montre son bloc de texte');
check(row(day, 'Couleur de l\'ombre') === undefined, 'sans ombre, ses réglages sont cachés');
row(day, 'Ombre').active = true;
flush();
check(/Ombre,.*Couleur de l'ombre/.test(rows(day).map(child => child.title).join()), 'l’ombre montre ses réglages');
const saved = () => JSON.parse(settings.get_string('widget-instances')).find(instance => instance.widget === 'reclock').config;
pickColor(dayColor, (_dialog, editor) => editor.set_rgba(red));
pickIndex(dayFont, 1);
check(undo(dayColor).sensitive && undo(dayFont).sensitive, 'un widget a les mêmes sélecteurs de couleur et de police');
undo(dayColor).emit('clicked');
flush();
check(!undo(dayColor).sensitive, 'réinitialiser une couleur de widget rend sa valeur par défaut');
descendants(reclockEditor).find(child => child instanceof Gtk.Button && child.label === 'Enregistrer').emit('clicked');
flush();
check(saved()['show-timezone'] === true && saved()['day-shadow'] === true && saved()['time-size'] === 44, 'les interrupteurs et les champs cachés sont enregistrés');
check(saved()['day-font'] === names[1], `la police du widget est enregistrée (${saved()['day-font']})`);
// The common dialog: "Annuler" closes without saving, "Terminé" closes the catalog, which has a tool instead of "Annuler".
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
descendants(rows(desktopWidgets).find(child => child.title === 'Horloge')).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Configurer ce widget').emit('clicked');
flush();
const cancelled = descendants(window).find(child => child instanceof Adw.Dialog && child.title === 'Horloge');
row(cancelled, 'Verrouiller').active = false;
button(cancelled, 'Annuler').emit('clicked');
check(closes('Horloge') && settings.get_string('widget-instances') === beforeCancel, 'annuler ferme le dialogue du widget sans enregistrer');
const importButton = descendants(adder).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Importer un dossier de widget');
const x = widget => widget.compute_bounds(adder)[1].get_x();
check(importButton && !button(adder, 'Annuler') && x(importButton) < x(button(adder, 'Terminé')), 'le catalogue a son bouton d’import à gauche');
button(adder, 'Terminé').emit('clicked');
check(closes('Ajouter un widget'), 'terminer ferme le catalogue');

// Every row can be removed, and the message gives it back with what it stored.
const placedTitles = () => rows(desktopWidgets).filter(isPlaced).map(child => child.title);
const placedIds = () => JSON.parse(settings.get_string('widget-instances')).map(({id}) => id).join();
const beforeRemoval = [placedIds(), placedTitles().length];
const removed = JSON.parse(settings.get_string('widget-instances')).find(({widget}) => widget === 'clock').id;
settings.set_string('widget-state', JSON.stringify({[removed]: {text: 'à garder'}}));
descendants(row(desktopWidgets, 'Horloge')).find(child => child instanceof Gtk.Button && child.tooltip_text === 'Supprimer ce widget').emit('clicked');
flush();
check(!placedTitles().includes('Horloge') && !placedIds().includes(removed), 'la corbeille supprime le widget');
const undoRemoval = button(window, 'Annuler');
undoRemoval?.emit('clicked');
flush();
check(placedIds() === beforeRemoval[0] && placedTitles().length === beforeRemoval[1], 'annuler le remet à sa place');
check(JSON.parse(settings.get_string('widget-state'))[removed]?.text === 'à garder', 'annuler rend le contenu du widget');
const more = descendants(row(desktopWidgets, 'Horloge')).find(child => child instanceof Gtk.MenuButton);
check(more.is_sensitive(), 'le menu « ⋯ » d’un widget est actif');
const wasLocked = JSON.parse(settings.get_string('widget-instances')).find(({id}) => id === removed).locked;
more.popup();
flush();
const menuGroup = more.menu_model?.get_item_link(0, 'section');
check(more.popover?.visible && menuGroup?.get_item_attribute_value(0, 'label', null).unpack() === (wasLocked ? 'Déverrouiller' : 'Verrouiller'), 'il s’ouvre avec ses actions');
more.popover?.activate_action('row.action-0', null);
flush();
check(JSON.parse(settings.get_string('widget-instances')).find(({id}) => id === removed).locked === !wasLocked, 'une action du menu agit sur le widget');
more.popdown();
const bar = {...JSON.parse(settings.get_string('widget-instances'))[0], id: 'in-bar', target: 'topbar'};
settings.set_string('widget-instances', JSON.stringify([bar]));
row(panelItems, 'Widgets de la barre supérieure').emit('activated');
flush();
check(barWidgets.get_mapped() && row(barWidgets, 'Horloge') !== undefined, 'la barre supérieure a la liste de ses widgets');
check(row(dockWidgets, 'Aucun widget') !== undefined, 'le Dock a la sienne');
model.showWidgets('topbar', 'DP-1', 'in-bar');
flush();
check(isOpen('Horloge'), '« Configurer ce widget » ouvre le widget au-dessus de la liste');
button(openDialogs('Horloge').at(-1), 'Enregistrer').emit('clicked');
check(closes('Horloge') && JSON.parse(settings.get_string('widget-instances'))[0].monitor === 'DP-1', 'un widget de la barre garde son écran');

// The window closes the dialogs still open first: it is asked again until it is gone, and everything is then released.
for (let tries = 0; tries < 100 && window.visible; tries++) {
    window.close();
    GLib.usleep(20000);
    flush();
}
check(!window.visible, 'la fenêtre se ferme');
System.exit(failures > 0 ? 1 : 0);
