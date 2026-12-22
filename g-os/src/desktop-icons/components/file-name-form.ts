import type St from 'gi://St';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {mountShellView} from 'gnome-extension-framework/ui';

/** The body of the rename and new-folder dialog: a title, the name, then the error if there is one. */
@Component({selector: 'g-os-file-name-form', templateUrl: './file-name-form.gtpl'})
export class FileNameForm {
    readonly title = input('');
    readonly name = input('');
    readonly error = signal('');
}

/** Fills `box` (the dialog's content layout) with the form; returns its entry and its error, to read the name and show errors. */
export function fillFileNameForm(box: St.BoxLayout, inputs: {title: string; name: string}) {
    const view = mountShellView(FileNameForm, inputs);
    box.add_child(view.view.node);
    return {error: view.instance.error, ...view.refs<{entry: St.Entry}>()};
}
