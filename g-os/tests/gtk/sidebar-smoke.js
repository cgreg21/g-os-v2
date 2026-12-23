// GTK smoke test of the preferences sidebar and its search: `npm run test:gtk` (needs gjs, GTK 4, libadwaita and xvfb-run).
// It builds the real window from the staged extension (tests/gtk/stage-prefs.mjs) with an in-memory GSettings backend.
import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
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
    for (let i = 0; i < 50 && GLib.MainContext.default().iteration(false); i++) {}
};
/** A search field emits its change after a short pause (typing): the test waits for it. */
const settle = () => {
    const loop = GLib.MainLoop.new(null, false);
    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 300, () => {
        loop.quit();
        return GLib.SOURCE_REMOVE;
    });
    loop.run();
    flush();
};

Adw.init();
const changes = [];
settings.connect('changed', (_settings, key) => changes.push(key));
const window = new Adw.PreferencesWindow();
fillPreferences(window, settings, extension);
window.present();
flush();

for (const layout of [':minimize,maximize,close', 'close,minimize,maximize:']) {
    Gtk.Settings.get_default().gtk_decoration_layout = layout;
    flush();
    const buttons = descendants(window).filter(child => child instanceof Gtk.Button && child.get_ancestor(Gtk.WindowControls) && child.get_mapped());
    check(['minimize', 'maximize', 'close'].every(name => buttons.filter(child => child.has_css_class(name)).length === 1),
        `la fenêtre se réduit, s’agrandit et se ferme (${layout})`);
}

const entry = descendants(window).find(child => child instanceof Gtk.SearchEntry);
check(entry !== undefined, 'la barre latérale a un champ de recherche');
const sidebarPages = descendants(window).filter(child => child instanceof Adw.PreferencesPage && child.name);
check(sidebarPages.length === 14, `14 sections nommées (${sidebarPages.map(page => page.name).join(', ')})`);

// The results are the activatable rows outside every page: the pages' own groups are boxed lists too.
const results = () => descendants(window).filter(child => child instanceof Adw.ActionRow && child.activatable && !child.get_ancestor(Adw.PreferencesPage));
entry.set_text('icônes');
settle();
const hits = results();
check(hits.length > 0, `la recherche « icônes » trouve des lignes (${hits.length})`);
check(new Set(hits.map(hit => `${hit.title} ${hit.subtitle}`)).size === hits.length, 'aucun résultat en double');
check(hits[0].title.toLowerCase().includes('icônes'), 'les titres viennent avant le reste');

entry.set_text('zzz-aucun-résultat');
settle();
check(results().length === 0, 'une recherche sans résultat n’affiche aucune ligne');

// Every word counts, wherever it is, without accents; a folded option is found, once.
entry.set_text('EPAISSEUR dock');
settle();
const thick = results();
check(thick.length === 2 && thick[0].title === 'Épaisseur de la bordure (px)' && thick[0].subtitle === 'Dock › Apparence › Style › Bordure'
    && thick[1].title === 'Bordure', `une option repliée est trouvée (${thick.map(hit => `${hit.title} : ${hit.subtitle}`).join(' ; ')})`);
thick[0].get_parent().emit('row-activated', thick[0]);
settle();
const block = descendants(window).find(child => child instanceof Adw.ExpanderRow && child.title === 'Bordure' && child.get_mapped());
const width = block && descendants(block).find(child => child instanceof Adw.SpinRow);
check(block?.expanded && width.has_css_class('g-os-pref-found') && window.get_focus()?.is_ancestor(width), 'ouvrir une option repliée la déplie et la montre');

entry.set_text('fond arrondi opacité');
settle();
results()[0].get_parent().emit('row-activated', results()[0]);
settle();
const off = descendants(window).find(child => child instanceof Adw.ExpanderRow && child.title === 'Fond arrondi');
check(!off.expanded && off.get_mapped() && off.has_css_class('g-os-pref-found'), 'l’option d’une fonction éteinte montre la fonction');

entry.set_text('icônes');
settle();
const first = results()[0];
first?.get_parent()?.emit('row-activated', first);
flush();
check(entry.get_text() === '', 'ouvrir un résultat efface la recherche');
const pageList = descendants(window).find(child => child instanceof Gtk.ListBox && child.has_css_class('navigation-sidebar'));
const content = descendants(window).find(child => child instanceof Adw.NavigationSplitView).content;
const shownPage = () => descendants(window).find(child => child instanceof Adw.PreferencesPage && child.get_mapped());
settle();
check(first.subtitle.startsWith(content.title) && first.subtitle.includes(shownPage().title), `ouvrir un résultat affiche sa page (${content.title}, ${shownPage().title})`);
pageList.select_row(pageList.get_row_at_index(3));
settle();
check(shownPage().name === 'widgets-desktop' && content.title === 'Widgets', `choisir une page l’affiche (${content.title})`);
const switcher = descendants(window).find(child => child instanceof Adw.InlineViewSwitcher);
pageList.select_row(pageList.get_row_at_index(2));
settle();
check(!switcher.visible, 'une page d’une seule section n’a pas d’onglets');
pageList.select_row(pageList.get_row_at_index(1));
settle();
check(switcher.visible && switcher.stack.pages.get_n_items() === 3, 'la barre supérieure a trois onglets');

entry.set_text('');
settle();
check(changes.length === 0, `la recherche n’écrit aucun réglage (${changes.join(', ')})`);

const banner = descendants(window).find(child => child instanceof Adw.Banner);
check(!banner.revealed, 'pas d’avertissement quand le Dock est affiché');
settings.set_boolean('show-dock', false);
settle();
check(!banner.revealed, 'la barre supérieure ne dépend pas du Dock');
pageList.select_row(pageList.get_row_at_index(0));
settle();
check(banner.revealed, 'les réglages d’un Dock masqué sont signalés');
banner.emit('button-clicked');
settle();
check(settings.get_boolean('show-dock') && !banner.revealed, 'l’avertissement réaffiche le Dock');

print(failures === 0 ? 'Recherche des préférences : OK' : `Recherche des préférences : ${failures} échec(s)`);
System.exit(failures === 0 ? 0 : 1);
