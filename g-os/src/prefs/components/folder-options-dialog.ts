import Adw from 'gi://Adw';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import {folderViewOptions} from '../../common/models/app-folders.ts';
import type {PrefsModel} from '../models/model.ts';
import type {FolderView} from './view-options.ts';

const VIEWS: FolderView[] = ['pile', 'grille'];

/** The options of one folder, edited in the dialog and saved together. */
@Component({selector: 'g-os-folder-options-form', templateUrl: './folder-options-dialog.gtpl'})
export class FolderOptionsForm {
    readonly m = input.required<PrefsModel>();
    readonly folderKey = input.required<string>();
    readonly files = input<'show' | 'hide'>('show');
    readonly excluded = input<string[]>([]);
    readonly edits = signal<Record<string, Record<string, number>>>({});

    values(view: FolderView): () => Record<string, number> {
        return () => ({...folderViewOptions(this.m().settings as any, view, this.folderKey()), ...this.edits.get()[view]});
    }

    edit(view: FolderView): (key: string, value: number) => void {
        return (key, value) => {
            const edits = this.edits.get();
            this.edits.set({...edits, [view]: {...edits[view], [key]: value}});
        };
    }

    /** Writes the shown values (`save`) or removes the folder's own options (`reset`). */
    store(response: 'save' | 'reset'): void {
        const stored = {...this.m().s['dock-view-options']};
        for (const view of VIEWS) {
            const key = `${this.folderKey()}:${view}`;
            if (response === 'reset') {
                delete stored[key];
            } else {
                const values = this.values(view)();
                stored[key] = Object.fromEntries(Object.entries(values).filter(([name]) => !this.excluded().includes(name)));
            }
        }
        this.m().s['dock-view-options'] = stored;
    }
}

/** Options of one folder (`folder:<uri>`, `app-folder:<id>` or a smart stack), replacing the defaults. */
export function editFolderViewOptions(m: PrefsModel, folderKey: string, title: string, isFileFolder: boolean, excluded: string[]): void {
    if (!m.writable('dock-view-options'))
        return;
    const form = m.mount(FolderOptionsForm, {m, folderKey, files: isFileFolder ? 'show' : 'hide', excluded});
    const dialog = new Adw.AlertDialog({heading: `Options : ${title}`, extra_child: form.view.node, default_response: 'save', close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    dialog.add_response('reset', 'Valeurs par défaut');
    dialog.add_response('save', 'Enregistrer');
    dialog.set_response_appearance('save', Adw.ResponseAppearance.SUGGESTED);
    dialog.connect('response', (_alert, response) => {
        if (m.writable('dock-view-options') && (response === 'save' || response === 'reset'))
            form.instance.store(response);
    });
    dialog.connect('closed', () => form.destroy());
    dialog.present(m.window);
}
