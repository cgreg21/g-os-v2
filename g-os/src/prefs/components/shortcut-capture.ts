import {Component, input, output, signal} from 'gnome-extension-framework/runtime';

/** The content of the dialog that waits for a new shortcut. */
@Component({selector: 'g-os-shortcut-capture', templateUrl: './shortcut-capture.gtpl'})
export class ShortcutCapture {
    /** What the shortcut opens. */
    readonly name = input.required<string>();
    /** Why the last shortcut pressed was not kept. */
    readonly refusal = signal('');
    readonly removed = output<void>();
}
