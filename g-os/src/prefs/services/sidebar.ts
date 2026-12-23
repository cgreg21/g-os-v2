import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import type {PrefsModel} from '../models/model.ts';
import {SearchResults} from '../components/search-results.ts';
import {Sidebar} from '../components/sidebar.ts';
import type {SectionedPage} from '../models/pages.ts';
import {widenPage} from './page-width.ts';
import {matches, revealRow, type RowHit} from './row-search.ts';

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
.g-os-pref-tile-profiles { background-color: #34c759; }
.g-os-pref-tile-desktop { background-color: #30b0c7; }
.g-os-pref-tile-widgets { background-color: #ff9f0a; }
.g-os-pref-tile-folders { background-color: #5e5ce6; }
.g-os-pref-tile-tools { background-color: #ff375f; }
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
@keyframes g-os-pref-found {
    from { background-color: alpha(@accent_bg_color, 0.45); }
}
row.g-os-pref-found { animation: g-os-pref-found 1600ms ease-out; }
`;

/**
 * Replaces the tabs of the preferences window by a sidebar (sidebar.gtpl) and shows the selected page beside it.
 *
 * The window is the one the Shell creates (an Adw.PreferencesWindow): it requires a visible page, so an unnamed
 * placeholder is added first and then replaced by the split view. The pages are shown by a stack that fades
 * from one to the next. Each page is a view stack of its sections, which the switcher under the header goes through;
 * the sections keep their own scrolling and their own rows.
 *
 * The search looks through the rows of every section (row-search.ts). Its results replace the page on the right;
 * choosing one opens its section, unfolds the block it is in and gives the focus to its row.
 *
 * Returns what opens a section of a page.
 */
export function installSidebar(m: PrefsModel, pages: readonly SectionedPage[]): (page: string, section: number) => void {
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
    const stacks = pages.map(({name, sections}) => {
        const view = new Adw.ViewStack({enable_transitions: true});
        for (const section of sections) {
            widenPage(section);
            view.add_titled(section, section.name, section.title);
        }
        stack.add_named(view, name);
        return view;
    });
    const results = m.mount(SearchResults<RowHit>, {});
    stack.add_named(results.view.node, RESULTS);
    const sidebar = m.mount(Sidebar, {m, pages, stacks}, stack);

    const {index: current, searching} = sidebar.instance;
    const show = (index: number): void => {
        current.set(index);
        searching.set(false);
        stack.set_visible_child_name(pages[index].name);
    };
    sidebar.instance.selected.subscribe(show);
    sidebar.instance.searched.subscribe(text => {
        if (!text.trim()) {
            show(current.get());
            return;
        }
        results.instance.hits.set(matches(pages, text));
        stack.set_visible_child_name(RESULTS);
        searching.set(true);
    });
    const open = (page: SectionedPage, section: Adw.PreferencesPage): void => {
        const index = pages.indexOf(page);
        sidebar.instance.clearSearch();
        sidebar.instance.select(index);
        show(index);
        stacks[index].set_visible_child(section);
    };
    results.instance.opened.subscribe(({row, section, page}) => {
        open(page, section);
        // Once the section is shown, so that the focus scrolls to the row.
        GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            revealRow(row);
            return GLib.SOURCE_REMOVE;
        });
    });

    const toasts = new Adw.ToastOverlay({child: sidebar.view.node});
    let shown: Adw.Toast | null = null;
    m.notify = (title, undo) => {
        const toast = new Adw.Toast({title, use_markup: false, button_label: undo ? 'Annuler' : null});
        // A message replaces the previous one: its "Annuler" must not wait.
        shown?.dismiss();
        shown = toast;
        toast.connect('dismissed', () => {
            if (shown === toast) shown = null;
        });
        if (undo) toast.connect('button-clicked', undo);
        toasts.add_toast(toast);
    };
    window.set_content(toasts);
    sidebar.instance.select(0);
    return (name, section) => {
        const page = pages.find(value => value.name === name)!;
        open(page, page.sections[section]);
    };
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
