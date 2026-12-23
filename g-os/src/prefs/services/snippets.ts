import Adw from 'gi://Adw';
import {effect} from 'gnome-extension-framework/runtime';
import {readSnippets, type Snippet} from '../../common/models/snippets.ts';
import type {PrefsModel} from '../models/model.ts';
import {SnippetForm} from '../components/snippet-form.ts';
import {FORM_WIDTH} from './page-width.ts';

const KEY = 'clipboard-snippets';

export const snippetsOf = (m: PrefsModel): Snippet[] => readSnippets(m.s[KEY]);

const write = (m: PrefsModel, snippets: readonly Snippet[]): void => {
    m.s[KEY] = JSON.stringify(snippets);
};

/** Creates a text (no `index`), or changes one. */
export function editSnippet(m: PrefsModel, index: number | null): void {
    const existing = index === null ? undefined : snippetsOf(m)[index];
    const form = m.mount(SnippetForm, {snippet: existing ?? {title: '', text: ''}});
    form.view.node.set_size_request(FORM_WIDTH, -1);
    const dialog = new Adw.AlertDialog({heading: existing ? 'Modifier le texte' : 'Nouveau texte', extra_child: form.view.node,
        close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    dialog.add_response('save', existing ? 'Enregistrer' : 'Ajouter');
    dialog.set_response_appearance('save', Adw.ResponseAppearance.SUGGESTED);
    const stop = effect(() => dialog.set_response_enabled('save', form.instance.text.get().trim() !== ''));
    dialog.connect('response', (_dialog, response) => {
        if (response !== 'save') return;
        const snippets = snippetsOf(m);
        // The list may have changed in the clipboard meanwhile: a text that is gone is added again.
        const place = existing ? snippets.findIndex(({title, text}) => title === existing.title && text === existing.text) : -1;
        write(m, place < 0 ? [...snippets, form.instance.result()] : snippets.map((other, position) => position === place ? form.instance.result() : other));
    });
    dialog.connect('closed', () => {
        stop();
        form.destroy();
    });
    dialog.present(m.window);
}

/** Removes a text; "Annuler" puts it back in its place. */
export function removeSnippet(m: PrefsModel, index: number): void {
    const before = snippetsOf(m);
    const removed = before[index];
    if (!removed) return;
    write(m, before.filter((_, position) => position !== index));
    m.notify(`Texte supprimé : ${(removed.title || removed.text.trim().split('\n')[0]!).slice(0, 40)}`, () => write(m, before));
}
