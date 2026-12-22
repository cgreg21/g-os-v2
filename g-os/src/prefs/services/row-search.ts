import Adw from 'gi://Adw';
import type Gtk from 'gi://Gtk';
import type {Hit} from '../components/search-results.ts';
import type {SectionedPage} from '../models/pages.ts';

/** A row that matches the search, with its section and its page. */
export interface RowHit extends Hit {
    readonly row: Adw.PreferencesRow;
    readonly section: Adw.PreferencesPage;
    readonly page: SectionedPage;
}

const FOUND = 'g-os-pref-found';

/** Lower case, without accents: « épaisseur » is found by « epais ». */
const plain = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * The rows that contain every word of the query in their title, their subtitle or their place (« bordure dock »),
 * those with a word in the title first. Folded rows are found too, hidden ones are not.
 */
export function matches(pages: readonly SectionedPage[], query: string): RowHit[] {
    const words = plain(query).split(/\s+/).filter(Boolean);
    const inTitle: RowHit[] = [];
    const elsewhere: RowHit[] = [];
    for (const page of pages) {
        for (const section of page.sections) {
            for (const row of rowsOf(section)) {
                const title = row.title ?? '';
                if (!title || !isShown(row, section)) continue;
                const place = placeOf(row, section, page);
                const text = plain([title, (row as Adw.ActionRow).subtitle ?? '', place].join(' '));
                if (words.every(word => text.includes(word)))
                    (words.some(word => plain(title).includes(word)) ? inTitle : elsewhere).push({row, section, page, title, place});
            }
        }
    }
    return [...inTitle, ...elsewhere];
}

/** Unfolds the blocks around a row, then gives it the focus and highlights it for a moment. */
export function revealRow(row: Adw.PreferencesRow): void {
    let target = row;
    for (let widget = row.get_parent(); widget; widget = widget.get_parent()) {
        if (!(widget instanceof Adw.ExpanderRow)) continue;
        // The options of a feature that is off cannot be unfolded: its own row is shown instead.
        if (widget.enable_expansion) widget.expanded = true;
        else target = widget;
    }
    target.grab_focus();
    target.remove_css_class(FOUND);
    target.add_css_class(FOUND);
}

/** « Dock › Apparence › Style › Bordure »: the page, its section when it has several, the group and the block. */
function placeOf(row: Gtk.Widget, section: Adw.PreferencesPage, page: SectionedPage): string {
    const inside: string[] = [];
    for (let widget = row.get_parent(); widget && widget !== section; widget = widget.get_parent()) {
        if (widget instanceof Adw.PreferencesGroup || widget instanceof Adw.ExpanderRow) inside.unshift(widget.title ?? '');
    }
    return [page.title, page.sections.length > 1 ? section.title : '', ...inside].filter(Boolean).join(' › ');
}

/** The preference rows under a widget, in order, without the header row that every expander has inside. */
function rowsOf(widget: Gtk.Widget, block: Adw.ExpanderRow | null = null): Adw.PreferencesRow[] {
    const found: Adw.PreferencesRow[] = [];
    for (let child = widget.get_first_child(); child; child = child.get_next_sibling()) {
        if (child instanceof Adw.PreferencesRow && child.title !== block?.title) found.push(child);
        found.push(...rowsOf(child, child instanceof Adw.ExpanderRow ? child : block));
    }
    return found;
}

/** Whether a row is shown, from the row up to its section: a hidden group or block hides its rows. */
function isShown(row: Gtk.Widget, section: Gtk.Widget): boolean {
    for (let widget: Gtk.Widget | null = row; widget && widget !== section; widget = widget.get_parent()) {
        if (!widget.get_visible()) return false;
    }
    return true;
}
