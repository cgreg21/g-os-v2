import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import GObject from 'gi://GObject';
import Gtk from 'gi://Gtk';

/** The GNOME palette: one hue per row, from light to dark. */
const PALETTE = [
    ['#99c1f1', '#62a0ea', '#3584e4', '#1c71d8', '#1a5fb4'],
    ['#8ff0a4', '#57e389', '#33d17a', '#2ec27e', '#26a269'],
    ['#f9f06b', '#f8e45c', '#f6d32d', '#f5c211', '#e5a50a'],
    ['#ffbe6f', '#ffa348', '#ff7800', '#e66100', '#c64600'],
    ['#f66151', '#ed333b', '#e01b24', '#c01c28', '#a51d2d'],
    ['#dc8add', '#c061cb', '#9141ac', '#813d9c', '#613583'],
    ['#cdab8f', '#b5835a', '#986a44', '#865e3c', '#63452c'],
    ['#ffffff', '#f6f5f4', '#deddda', '#c0bfbc', '#9a9996'],
    ['#77767b', '#5e5c64', '#3d3846', '#241f31', '#000000'],
];
const CHECK_SIZE = 6;

const parseColor = (text: string): Gdk.RGBA => {
    const color = new Gdk.RGBA();
    color.parse(text);
    return color;
};

/** A colour over a checkerboard, so its transparency shows. */
function swatch(width: number, height: number, color: () => Gdk.RGBA): Gtk.DrawingArea {
    const area = new Gtk.DrawingArea({content_width: width, content_height: height, css_classes: ['card'], overflow: Gtk.Overflow.HIDDEN});
    area.set_draw_func((_area, cr: any, areaWidth, areaHeight) => {
        cr.setSourceRGB(0.75, 0.75, 0.75);
        cr.paint();
        cr.setSourceRGB(0.45, 0.45, 0.45);
        for (let y = 0; y < areaHeight; y += CHECK_SIZE) {
            for (let x = (y / CHECK_SIZE) % 2 * CHECK_SIZE; x < areaWidth; x += CHECK_SIZE * 2)
                cr.rectangle(x, y, CHECK_SIZE, CHECK_SIZE);
        }
        cr.fill();
        Gdk.cairo_set_source_rgba(cr, color());
        cr.paint();
        cr.$dispose();
    });
    return area;
}

/**
 * Asks for a colour: the fine controls (hue, transparency, code, pick on screen) beside the palette. Everything is in
 * view at once, whereas Gtk.ColorDialog hides the fine controls behind a "+" and scrolls.
 */
function chooseColor(parent: Gtk.Widget, initial: Gdk.RGBA, chosen: (color: Gdk.RGBA) => void): void {
    const editor = new Gtk.ColorChooserWidget({show_editor: true, use_alpha: true});
    editor.set_rgba(initial);
    // GTK only paints the plane of shades when the hue changes on a mapped widget, and a dialog is laid out before it is mapped.
    editor.connect('map', () => {
        const color = editor.get_rgba();
        for (const hue of ['#ff0000', '#00ffff'])
            editor.set_rgba(parseColor(hue));
        editor.set_rgba(color);
    });
    const palette = new Gtk.Grid({row_spacing: 4, column_spacing: 4, row_homogeneous: true, valign: Gtk.Align.CENTER});
    PALETTE.forEach((shades, row) => shades.forEach((text, column) => {
        const color = parseColor(text);
        const button = new Gtk.Button({child: swatch(28, 28, () => color), tooltip_text: text, css_classes: ['flat', 'g-os-pref-swatch']});
        button.connect('clicked', () => {
            // The transparency already set is kept, unless it would hide the colour just chosen.
            const picked = color.copy();
            picked.alpha = editor.get_rgba().alpha || 1;
            editor.set_rgba(picked);
        });
        palette.attach(button, column, row, 1, 1);
    }));
    const content = new Gtk.Box({spacing: 18, margin_start: 12, margin_end: 18, margin_top: 6, margin_bottom: 18});
    content.append(editor);
    content.append(palette);

    const dialog = new Adw.Dialog({title: 'Choisir la couleur'});
    const cancel = new Gtk.Button({label: 'Annuler'});
    const select = new Gtk.Button({label: 'Sélectionner', css_classes: ['suggested-action']});
    const header = new Adw.HeaderBar({show_start_title_buttons: false, show_end_title_buttons: false});
    header.pack_start(cancel);
    header.pack_end(select);
    const view = new Adw.ToolbarView({content});
    view.add_top_bar(header);
    dialog.child = view;
    cancel.connect('clicked', () => dialog.close());
    select.connect('clicked', () => {
        chosen(editor.get_rgba());
        dialog.close();
    });
    dialog.present(parent);
}

/** The colour button of the preferences: it shows its `rgba`, and a click asks for another one. */
const ColorButton = GObject.registerClass({
    Properties: {
        rgba: GObject.ParamSpec.boxed('rgba', 'Colour', 'The chosen colour', GObject.ParamFlags.READWRITE, Gdk.RGBA.$gtype),
    },
}, class ColorButton extends Gtk.Button {
    private color = new Gdk.RGBA();
    private readonly sample = swatch(36, 20, () => this.color);

    constructor(props: Partial<Gtk.Button.ConstructorProps> = {}) {
        super({valign: Gtk.Align.CENTER, tooltip_text: 'Choisir une couleur', ...props});
        this.set_child(this.sample);
        this.connect('clicked', () => chooseColor(this, this.color, color => {
            this.rgba = color;
        }));
    }

    get rgba(): Gdk.RGBA {
        return this.color;
    }

    set rgba(color: Gdk.RGBA) {
        if (this.color.equal(color))
            return;
        this.color = color;
        this.sample.queue_draw();
        this.notify('rgba');
    }
});

/** The colour is applied after the construction, as GEF binds it. */
export function createColorButton({rgba, ...props}: Record<string, unknown>): Gtk.Button {
    const button = new ColorButton(props as Partial<Gtk.Button.ConstructorProps>);
    if (rgba)
        button.rgba = rgba as Gdk.RGBA;
    return button;
}
