import GLib from 'gi://GLib';
import type Gtk from 'gi://Gtk';

const SAMPLE = 'Portez ce vieux whisky 0123';

/** `text` drawn in a font family, as Pango markup; the font of the theme without a family. */
export function inFamily(family: string, text: string, size = 'medium'): string {
    const escaped = GLib.markup_escape_text(text, -1);
    return family ? `<span font_family="${GLib.markup_escape_text(family, -1)}" size="${size}">${escaped}</span>` : escaped;
}

export const fontSample = (family: string) => inFamily(family, SAMPLE, 'x-large');

let families: string[] | undefined;

/** The installed font families, sorted; read once, when a picker opens for the first time. */
export function fontFamilies(widget: Gtk.Widget): string[] {
    return families ??= widget.get_pango_context().list_families().map(family => family.get_name())
        .sort((first, second) => first.localeCompare(second));
}
