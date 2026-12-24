import type Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

export interface PicturedChoice {
    readonly label: string;
    readonly picture: Gio.Icon;
}

/** The picture of a choice above its name. */
export function createPictureCard({label, picture}: PicturedChoice): Gtk.Widget {
    const card = new Gtk.Box({orientation: Gtk.Orientation.VERTICAL, spacing: 4, margin_top: 6, margin_bottom: 4});
    card.append(new Gtk.Image({gicon: picture, pixel_size: 84}));
    card.append(new Gtk.Label({label, css_classes: ['caption']}));
    return card;
}
