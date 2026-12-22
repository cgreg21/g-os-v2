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
fillPreferences(window, settings, extension, () => {});
window.present();
flush();

const entry = descendants(window).find(child => child instanceof Gtk.SearchEntry);
check(entry !== undefined, 'la barre latérale a un champ de recherche');
const sidebarPages = descendants(window).filter(child => child instanceof Adw.PreferencesPage && child.name);
check(sidebarPages.length === 6, `6 pages nommées (${sidebarPages.map(page => page.name).join(', ')})`);

// The results are the activatable rows outside every page: the pages' own groups are boxed lists too.
const results = () => descendants(window).filter(child => child instanceof Adw.ActionRow && child.activatable && !child.get_ancestor(Adw.PreferencesPage));
entry.set_text('icônes');
settle();
const hits = results();
check(hits.length > 0, `la recherche « icônes » trouve des lignes (${hits.length})`);
check(hits.every(hit => (hit.title ?? '').toLowerCase().includes('icônes')), 'chaque résultat contient le texte cherché');

entry.set_text('zzz-aucun-résultat');
settle();
check(results().length === 0, 'une recherche sans résultat n’affiche aucune ligne');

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
check(first.subtitle.startsWith(shownPage().title) && content.title === shownPage().title
    && pageList.get_selected_row().get_index() === sidebarPages.indexOf(shownPage()), `ouvrir un résultat affiche sa page (${content.title})`);
pageList.select_row(pageList.get_row_at_index(3));
settle();
check(shownPage() === sidebarPages[3] && content.title === sidebarPages[3].title, `choisir une page l’affiche (${content.title})`);

entry.set_text('');
settle();
check(changes.length === 0, `la recherche n’écrit aucun réglage (${changes.join(', ')})`);

print(failures === 0 ? 'Recherche des préférences : OK' : `Recherche des préférences : ${failures} échec(s)`);
System.exit(failures === 0 ? 0 : 1);
