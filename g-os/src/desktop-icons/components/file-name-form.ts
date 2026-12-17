import type St from 'gi://St';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** The body of the rename and new-folder dialog: a title, the name, then the error if there is one. */
@Component({selector: 'g-os-file-name-form', templateUrl: './file-name-form.gtpl'})
export class FileNameForm {
    readonly title = input('');
    readonly name = input('');
    readonly error = signal('');
    entry: St.Entry | null = null;
    readonly refs = {entry: (entry: St.Entry) => { this.entry = entry; }};
}

/** Fills `box` (the dialog's content layout) with the form; returns the form to read the name and show errors. */
export function fillFileNameForm(box: St.BoxLayout, inputs: {title: string; name: string}): FileNameForm & {entry: St.Entry} {
    const view = mountShellView(FileNameForm, inputs);
    box.add_child(view.view.node);
    return view.instance as FileNameForm & {entry: St.Entry};
}
