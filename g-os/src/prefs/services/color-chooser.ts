import Gdk from 'gi://Gdk?version=4.0';
import type Gtk from 'gi://Gtk';
import type {DrawFunction} from 'gnome-extension-framework/runtime';
import type {PrefsModel} from '../models/model.ts';
import {ColorChooser} from '../components/color-chooser.ts';
import {openDialog} from './dialog.ts';

/** The GNOME palette: one hue per row, from light to dark. */
export const PALETTE = [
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

export function parseColor(text: string): Gdk.RGBA {
    const color = new Gdk.RGBA();
    color.parse(text);
    return color;
}

/** Draws a colour over a checkerboard, so its transparency shows. */
export const drawSwatch = (color: Gdk.RGBA): DrawFunction<any> => (context, width, height) => {
    context.setSourceRGB(0.75, 0.75, 0.75);
    context.paint();
    context.setSourceRGB(0.45, 0.45, 0.45);
    for (let y = 0; y < height; y += CHECK_SIZE) {
        for (let x = (y / CHECK_SIZE) % 2 * CHECK_SIZE; x < width; x += CHECK_SIZE * 2)
            context.rectangle(x, y, CHECK_SIZE, CHECK_SIZE);
    }
    context.fill();
    Gdk.cairo_set_source_rgba(context, color);
    context.paint();
};

/** GTK only paints the plane of shades when the hue changes on a mapped widget, and a dialog is laid out before it is mapped. */
export function paintShades(editor: Gtk.ColorChooserWidget): void {
    const color = editor.get_rgba();
    for (const hue of ['#ff0000', '#00ffff'])
        editor.set_rgba(parseColor(hue));
    editor.set_rgba(color);
}

/** Puts a colour of the palette in the editor. The transparency already set is kept, unless it would hide the colour. */
export function applyShade(editor: Gtk.ColorChooserWidget, shade: string): void {
    const color = parseColor(shade);
    color.alpha = editor.get_rgba().alpha || 1;
    editor.set_rgba(color);
}

/** Asks for a colour, from `initial`. */
export function chooseColor(m: PrefsModel, parent: Gtk.Widget, initial: Gdk.RGBA, chosen: (color: Gdk.RGBA) => void): void {
    const view = m.mount(ColorChooser, {initial});
    openDialog(m, view.view.node, {title: 'Choisir la couleur', action: 'Sélectionner', parent,
        accept: () => chosen(view.instance.editor().get_rgba()), closed: () => view.destroy()});
}
