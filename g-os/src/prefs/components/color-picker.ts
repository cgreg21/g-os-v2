import type Gdk from 'gi://Gdk?version=4.0';
import type Gtk from 'gi://Gtk';
import {Component, inject, model, viewChild} from 'gnome-extension-framework/runtime';
import {chooseColor} from '../services/color-chooser.ts';
import {PREFS_MODEL} from '../services/prefs-token.ts';

/** The colour button of the preferences: it shows its colour, and a click asks for another one. */
@Component({selector: 'g-os-color-picker', templateUrl: './color-picker.gtpl'})
export class ColorPicker {
    readonly rgba = model.required<Gdk.RGBA>();
    private readonly prefs = inject(PREFS_MODEL);
    private readonly button = viewChild.required<Gtk.Button>('button');

    choose(): void {
        chooseColor(this.prefs, this.button(), this.rgba(), color => this.rgba.set(color));
    }
}
