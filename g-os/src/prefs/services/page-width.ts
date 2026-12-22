import Adw from 'gi://Adw';
import type Gtk from 'gi://Gtk';

/** The widest content of a page: libadwaita stops at 600 px, which leaves the larger windows of g-os half empty. */
const CONTENT_WIDTH = 800;
/** The width of a form in an alert dialog, which is as narrow as its content allows; it fits the narrowest window. */
export const FORM_WIDTH = 520;

/** Lets the groups of a preferences page use the width of a larger window. */
export function widenPage(page: Gtk.Widget): void {
    const clamp = findClamp(page);
    if (clamp) {
        clamp.maximum_size = CONTENT_WIDTH;
        clamp.tightening_threshold = CONTENT_WIDTH;
    }
}

/** The clamp around the groups: a page has no property for its width. */
function findClamp(widget: Gtk.Widget): Adw.Clamp | null {
    if (widget instanceof Adw.Clamp)
        return widget;
    for (let child = widget.get_first_child(); child; child = child.get_next_sibling()) {
        const found = findClamp(child);
        if (found)
            return found;
    }
    return null;
}
