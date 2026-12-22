import type Adw from 'gi://Adw';
import {Component, input, output} from 'gnome-extension-framework/runtime';

/** The button at the start of a dialog that has nothing to cancel. */
export interface DialogTool {
    readonly icon: string;
    readonly tooltip: string;
    readonly sensitive: boolean;
}

/**
 * The look of every dialog of the preferences, as the macOS settings do: "Annuler" (or a tool) on the left, the blue
 * main action on the right, the content below. services/dialog.ts opens it.
 */
@Component({selector: 'g-os-dialog', templateUrl: './dialog.gtpl'})
export class Dialog {
    readonly action = input.required<string>();
    readonly tool = input<DialogTool | null>(null);
    /** The tabs of the content, if any. */
    readonly sections = input<Adw.ViewStack | null>(null);
    readonly accepted = output<void>();
    readonly toolClicked = output<void>();
}
