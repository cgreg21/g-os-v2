import Adw from 'gi://Adw';
import type {PrefsModel} from '../models/model.ts';
import {FolderOptionsForm} from '../components/folder-options-dialog.ts';
import type {FolderView} from '../components/view-options.ts';

const VIEWS: FolderView[] = ['pile', 'grille'];

/** Combo index of a stored view: 0 default, 1 stack, 2 grid. */
export const viewIndex = (value: number | undefined) => value === 0 || value === 1 ? value + 1 : 0;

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

/**
 * Saves the options shown for a folder in both views, without the excluded ones (`save`), or removes the folder's own
 * options so that the defaults apply again (`reset`).
 */
export function storeFolderViewOptions(m: PrefsModel, folderKey: string, response: 'save' | 'reset',
    shownValues: (view: FolderView) => Record<string, number>, excluded: string[]): void {
    const stored = {...m.s['dock-view-options']};
    for (const view of VIEWS) {
        const key = `${folderKey}:${view}`;
        if (response === 'reset') {
            delete stored[key];
        } else {
            const values = shownValues(view);
            stored[key] = Object.fromEntries(Object.entries(values).filter(([name]) => !excluded.includes(name)));
        }
    }
    m.s['dock-view-options'] = stored;
}
