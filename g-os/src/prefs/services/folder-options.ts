import Adw from 'gi://Adw';
import {readAppFolders} from '../../common/models/app-folders.ts';
import {FOLDER_VIEWS, storedView, type FolderView} from '../../common/models/folder-views.ts';
import type {PrefsModel} from '../models/model.ts';
import {FolderOptionsForm} from '../components/folder-options-dialog.ts';
import {FORM_WIDTH} from './page-width.ts';
export {storeFolderViewOptions} from '../models/folder-view-store.ts';


/** Combo index of a stored view: 0 for the default one, then the views in their order. */
export const viewIndex = (value: number | undefined) => storedView(value) + 1;

/** The view that a folder opens with: its options are those to change first. */
function shownView(m: PrefsModel, folderKey: string): FolderView {
    const [, kind, id] = /^(app-folder|folder):(.*)$/s.exec(folderKey) ?? [];
    const own = kind === 'app-folder'
        ? readAppFolders(m.settings).find(folder => folder.id === id)?.view
        : m.s['dock-folder-views'][id ?? ''];
    const chosen = storedView(own);
    return FOLDER_VIEWS[chosen >= 0 ? chosen : m.s['dock-folder-view']]!.key;
}

/** Options of one folder (`folder:<uri>`, `app-folder:<id>` or a smart stack), replacing the defaults. */
export function editFolderViewOptions(m: PrefsModel, folderKey: string, title: string, isFileFolder: boolean, excluded: string[]): void {
    if (!m.writable('dock-view-options'))
        return;
    const form = m.mount(FolderOptionsForm, {m, folderKey, files: isFileFolder ? 'show' : 'hide', excluded, first: shownView(m, folderKey)});
    form.view.node.set_size_request(FORM_WIDTH, -1);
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
