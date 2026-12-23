import type Clutter from 'gi://Clutter';
import {Component, input, output, signal} from 'gnome-extension-framework/runtime';
import type {MiniWindowState} from '../models/mini-window.ts';

/** The live picture of a window, with a button to take it away under the pointer. */
@Component({selector: 'g-os-mini-window', templateUrl: './mini-window.gtpl'})
export class MiniWindow {
    readonly state = input.required<MiniWindowState>();
    readonly source = input.required<Clutter.Actor>();
    readonly closed = output<void>();
    readonly hovered = signal(false);
}
