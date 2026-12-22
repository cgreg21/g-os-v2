import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import {widenPage} from './page-width.ts';

/** The pages of the sidebar: each keeps its own name, title and icon, as the templates declare them. */
type SidebarPage = Adw.PreferencesPage;

/** A row that matches the search: where it is and the page it belongs to. */
interface Hit {
    readonly row: Adw.PreferencesRow;
    readonly page: SidebarPage;
    readonly section: string;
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
 * Replaces the tabs of the preferences window by a sidebar, as in the macOS System Settings: a search field and
 * the list of the pages on the left (icon and title), the selected page on the right, under a header that names it.
 *
 * The window is the one the Shell creates (an Adw.PreferencesWindow): it requires a visible page, so an unnamed
 * placeholder is added first and then replaced by the split view. The pages are shown by a stack that fades
 * from one to the next, and they keep their own scrolling and their own rows.
 *
 * The search looks through the rows of every page (their titles, the visible ones only). Its results replace the
 * page on the right; choosing one opens its page and gives the focus to its row, so the row is in view.
 */
export function installSidebar(window: Adw.PreferencesWindow, pages: readonly SidebarPage[]): void {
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

    const results = new Gtk.ListBox({selection_mode: Gtk.SelectionMode.NONE, css_classes: ['boxed-list']});
    const resultsPane = new Gtk.ScrolledWindow({child: resultsBox(results), vexpand: true, hscrollbar_policy: Gtk.PolicyType.NEVER});
    stack.add_named(resultsPane, RESULTS);

    const content = new Adw.NavigationPage({title: pages[0]?.title ?? ''});
    const contentBar = new Adw.ToolbarView();
    contentBar.add_top_bar(new Adw.HeaderBar());
    contentBar.set_content(stack);
    content.set_child(contentBar);

    const rows = new Gtk.ListBox({selection_mode: Gtk.SelectionMode.SINGLE, css_classes: ['navigation-sidebar', 'g-os-pref-sidebar']});
    const sidebarRows = pages.map((page) => sidebarRow(page));
    for (const row of sidebarRows) rows.append(row);

    let current = pages[0];
    const show = (page: SidebarPage | undefined): void => {
        if (!page) return;
        current = page;
        stack.set_visible_child_name(page.name ?? '');
        content.set_title(page.title ?? '');
    };
    rows.connect('row-selected', (_list: Gtk.ListBox, row: Gtk.ListBoxRow | null) => {
        const index = row ? sidebarRows.indexOf(row) : -1;
        if (index >= 0) show(pages[index]);
    });

    const hitOf = new Map<Gtk.Widget, Hit>();
    const search = new Gtk.SearchEntry({placeholder_text: 'Rechercher', hexpand: true});
    const showResults = (query: string): void => {
        if (!query) {
            show(current);
            return;
        }
        const hits = matches(pages, query);
        results.remove_all();
        hitOf.clear();
        if (hits.length === 0) {
            results.append(emptyRow());
        }
        for (const hit of hits) {
            const line = hitRow(hit);
            hitOf.set(line, hit);
            results.append(line);
        }
        stack.set_visible_child_name(RESULTS);
        content.set_title('Recherche');
    };
    /** Opens the page of a result and gives the focus to its row, once the page is shown. */
    const open = (hit: Hit): void => {
        search.set_text('');
        const index = pages.indexOf(hit.page);
        rows.select_row(sidebarRows[index] ?? null);
        GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            hit.row.grab_focus();
            return GLib.SOURCE_REMOVE;
        });
    };
    results.connect('row-activated', (_list: Gtk.ListBox, row: Gtk.ListBoxRow) => {
        const hit = hitOf.get(row);
        if (hit) open(hit);
    });
    search.connect('search-changed', () => showResults(search.get_text().trim().toLowerCase()));
    search.connect('stop-search', () => search.set_text(''));

    const sidebarBox = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 8, margin_start: 8, margin_end: 8, margin_top: 6});
    sidebarBox.append(search);
    const scroll = new Gtk.ScrolledWindow({child: rows, vexpand: true, hscrollbar_policy: Gtk.PolicyType.NEVER});
    sidebarBox.append(scroll);
    const sidebarBar = new Adw.ToolbarView();
    sidebarBar.add_top_bar(new Adw.HeaderBar({show_title: true, title_widget: new Gtk.Label({label: 'Réglages', css_classes: ['heading']})}));
    sidebarBar.set_content(sidebarBox);
    const sidebar = new Adw.NavigationPage({title: 'Réglages'});
    sidebar.set_child(sidebarBar);

    const split = new Adw.NavigationSplitView({min_sidebar_width: 200, max_sidebar_width: 240, sidebar, content});
    window.set_content(split);
    rows.select_row(sidebarRows[0] ?? null);
}

/** Every visible row of every page whose title contains the query. */
function matches(pages: readonly SidebarPage[], query: string): Hit[] {
    return pages.flatMap((page) => rowsOf(page)
        .filter((row) => isShown(row, page) && (row.title ?? '').toLowerCase().includes(query))
        .map((row) => ({row, page, section: groupTitle(row)})));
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

/** One row of the sidebar: the icon of the page on its coloured tile, and its title. */
function sidebarRow(page: SidebarPage): Gtk.ListBoxRow {
    const row = new Gtk.ListBoxRow();
    const box = new Gtk.Box({spacing: 10, margin_start: 8, margin_end: 8, margin_top: 5, margin_bottom: 5});
    const tile = new Gtk.Box({halign: Gtk.Align.CENTER, valign: Gtk.Align.CENTER, css_classes: ['g-os-pref-tile', `g-os-pref-tile-${page.name ?? ''}`]});
    tile.append(new Gtk.Image({icon_name: page.icon_name ?? 'preferences-system-symbolic', pixel_size: 14, margin_start: 5, margin_end: 5, margin_top: 5, margin_bottom: 5}));
    box.append(tile);
    box.append(new Gtk.Label({label: page.title ?? '', xalign: 0, hexpand: true}));
    row.set_child(box);
    return row;
}

/** The scrollable box of the results: a group that holds the matching rows. */
function resultsBox(list: Gtk.ListBox): Gtk.Box {
    const box = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, margin_start: 24, margin_end: 24, margin_top: 18, margin_bottom: 24});
    box.append(list);
    return box;
}

/** A result: the title of the row, with its page and section as subtitle. */
function hitRow(hit: Hit): Adw.ActionRow {
    const line = new Adw.ActionRow({
        title: hit.row.title ?? '',
        subtitle: [hit.page.title, hit.section].filter(Boolean).join(' — '),
        activatable: true,
    });
    line.add_suffix(new Gtk.Image({icon_name: 'go-next-symbolic'}));
    return line;
}

/** Shown when no row matches the search. */
function emptyRow(): Gtk.ListBoxRow {
    const row = new Gtk.ListBoxRow({activatable: false});
    row.set_child(new Adw.StatusPage({title: 'Aucun résultat', icon_name: 'system-search-symbolic'}));
    return row;
}
