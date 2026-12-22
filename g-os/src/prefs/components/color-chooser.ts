import type Gdk from 'gi://Gdk?version=4.0';
import type Gtk from 'gi://Gtk';
import {Component, input, viewChild} from 'gnome-extension-framework/runtime';
import {applyShade, PALETTE, paintShades, parseColor} from '../services/color-chooser.ts';

/**
 * The content of the colour dialog: the fine controls (hue, transparency, code, pick on screen) beside the palette.
 * Everything is in view at once, whereas Gtk.ColorDialog hides the fine controls behind a "+" and scrolls.
 */
@Component({selector: 'g-os-color-chooser', templateUrl: './color-chooser.gtpl'})
export class ColorChooser {
    readonly initial = input.required<Gdk.RGBA>();
    readonly editor = viewChild.required<Gtk.ColorChooserWidget>('editor');
    readonly palette = PALETTE;
    readonly parse = parseColor;

    paint(): void {
        paintShades(this.editor());
    }

    apply(shade: string): void {
        applyShade(this.editor(), shade);
    }
}
