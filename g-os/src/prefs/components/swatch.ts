import type Gdk from 'gi://Gdk?version=4.0';
import {Component, computed, input} from 'gnome-extension-framework/runtime';
import {drawSwatch} from '../services/color-chooser.ts';

/** A colour over a checkerboard. */
@Component({selector: 'g-os-swatch', templateUrl: './swatch.gtpl'})
export class Swatch {
    readonly color = input.required<Gdk.RGBA>();
    readonly width = input(28);
    readonly height = input(28);
    readonly draw = computed(() => drawSwatch(this.color()));
}
