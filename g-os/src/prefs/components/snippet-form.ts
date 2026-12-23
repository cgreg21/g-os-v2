import {Component, input, signal} from 'gnome-extension-framework/runtime';
import type {Snippet} from '../../common/models/snippets.ts';

/** A text ready to paste: its name, if it needs one, and its lines. */
@Component({selector: 'g-os-snippet-form', templateUrl: './snippet-form.gtpl'})
export class SnippetForm {
    readonly snippet = input.required<Snippet>();
    readonly title = signal('');
    readonly text = signal('');

    onInit(): void {
        this.title.set(this.snippet().title);
        this.text.set(this.snippet().text);
    }

    result(): Snippet {
        return {title: this.title.get().trim(), text: this.text.get()};
    }
}
