import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import type {PrefsModel} from '../models/model.ts';
import {SearchResults, type Hit} from '../components/search-results.ts';
import {Sidebar} from '../components/sidebar.ts';
import {widenPage} from './page-width.ts';

/** A row that matches the search, and the page it belongs to. */
interface RowHit extends Hit {
    readonly row: Adw.PreferencesRow;
    readonly page: Adw.PreferencesPage;
}

const RESULTS = 'results';
/** The narrowest preferences window: the sidebar plus a content column where a row keeps its title readable. */
const PREFERENCES_MIN_WIDTH = 720;
/** The size the window opens at; the Shell keeps it inside the work area of a small screen. */
const PREFERENCES_SIZE = [1080, 820] as const;

/**
 * The look of the sidebar, as in the macOS System Settings: a coloured tile behind the icon of each page, a rounded
 * selection in the accent blue. Loaded once, for the whole preferences window.
 */
const SIDEBAR_CSS = `
.g-os-pref-tile {
    min-width: 24px;
    min-height: 24px;
    border-radius: 6px;
    color: #ffffff;
}
.g-os-pref-tile-dock { background-color: #0a84ff; }
.g-os-pref-tile-panel { background-color: #8e8e93; }
.g-os-pref-tile-desktop { background-color: #30b0c7; }
.g-os-pref-tile-widgets { background-color: #ff9f0a; }
.g-os-pref-tile-folders { background-color: #5e5ce6; }
.g-os-pref-tile-system { background-color: #636366; }
.g-os-pref-swatch {
    padding: 2px;
    min-width: 0;
    min-height: 0;
}
.g-os-pref-sidebar > row {
    border-radius: 10px;
    margin: 1px 0;
}
.g-os-pref-sidebar > row:selected {
    background-color: rgba(10, 132, 255, 0.22);
}
`;

/**
 * Replaces the tabs of the preferences window by a sidebar (sidebar.gtpl) and shows the selected page beside it.
 *
 * The window is the one the Shell creates (an Adw.PreferencesWindow): it requires a visible page, so an unnamed
 * placeholder is added first and then replaced by the split view. The pages are shown by a stack that fades
 * from one to the next, and they keep their own scrolling and their own rows.
 *
 * The search looks through the rows of every page (their titles, the visible ones only). Its results replace the
 * page on the right; choosing one opens its page and gives the focus to its row, so the row is in view.
 */
export function installSidebar(m: PrefsModel, pages: readonly Adw.PreferencesPage[]): void {
    const {window} = m;
    loadSidebarStyle();
    // Rows put a title, a dropdown and icon buttons side by side: below this width the titles are squeezed to a few pixels.
    window.set_size_request(PREFERENCES_MIN_WIDTH, -1);
    window.set_default_size(...PREFERENCES_SIZE);
    // Unnamed on purpose: the page names are the sidebar's pages, and the Shell only needs one visible page.
    window.add(new Adw.PreferencesPage());
    window.search_enabled = false;

    const stack = new Gtk.Stack({
        transition_type: Gtk.StackTransitionType.CROSSFADE,
        transition_duration: 160,
        hexpand: true,
        vexpand: true,
    });
    for (const page of pages) {
        widenPage(page);
        stack.add_named(page, page.name ?? '');
    }
    const results = m.mount(SearchResults<RowHit>, {});
    stack.add_named(results.view.node, RESULTS);
    const sidebar = m.mount(Sidebar, {pages}, stack);

    let current = pages[0];
    const show = (page: Adw.PreferencesPage): void => {
        current = page;
        stack.set_visible_child_name(page.name ?? '');
        sidebar.instance.title.set(page.title ?? '');
    };
    sidebar.instance.selected.subscribe(index => show(pages[index]));
    sidebar.instance.searched.subscribe(text => {
        const query = text.trim().toLowerCase();
        if (!query) {
            show(current);
            return;
        }
        results.instance.hits.set(matches(pages, query));
        stack.set_visible_child_name(RESULTS);
        sidebar.instance.title.set('Recherche');
    });
    // Opens the page of a result and gives the focus to its row, once the page is shown.
    results.instance.opened.subscribe(({row, page}) => {
        sidebar.instance.clearSearch();
        sidebar.instance.select(pages.indexOf(page));
        GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            row.grab_focus();
            return GLib.SOURCE_REMOVE;
        });
    });

    window.set_content(sidebar.view.node);
    sidebar.instance.select(0);
}

/** Every visible row of every page whose title contains the query. */
function matches(pages: readonly Adw.PreferencesPage[], query: string): RowHit[] {
    return pages.flatMap((page) => rowsOf(page)
        .filter((row) => isShown(row, page) && (row.title ?? '').toLowerCase().includes(query))
        .map((row) => ({row, page, title: row.title ?? '', place: [page.title, groupTitle(row)].filter(Boolean).join(' — ')})));
}

/** The title of the group a row belongs to, if any. */
function groupTitle(row: Gtk.Widget): string {
    for (let widget: Gtk.Widget | null = row.get_parent(); widget; widget = widget.get_parent()) {
        if (widget instanceof Adw.PreferencesGroup) return widget.title ?? '';
    }
    return '';
}

/** The preference rows under a widget, in order. */
function rowsOf(widget: Gtk.Widget): Adw.PreferencesRow[] {
    const found: Adw.PreferencesRow[] = [];
    for (let child = widget.get_first_child(); child; child = child.get_next_sibling()) {
        if (child instanceof Adw.PreferencesRow) found.push(child);
        found.push(...rowsOf(child));
    }
    return found;
}

/** Whether a row is shown, from the row up to its page: a hidden group or an advanced block hides its rows. */
function isShown(row: Gtk.Widget, page: Gtk.Widget): boolean {
    for (let widget: Gtk.Widget | null = row; widget && widget !== page; widget = widget.get_parent()) {
        if (!widget.get_visible()) return false;
    }
    return true;
}

let styleLoaded = false;

/** Adds the sidebar's style to the display, once. */
function loadSidebarStyle(): void {
    if (styleLoaded) return;
    const display = Gdk.Display.get_default();
    if (!display) return;
    const provider = new Gtk.CssProvider();
    provider.load_from_string(SIDEBAR_CSS);
    Gtk.StyleContext.add_provider_for_display(display, provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
    styleLoaded = true;
}
