import {FOLDER_VIEWS, type FolderView} from '../../common/models/folder-views.ts';
import type {PrefsModel} from './model.ts';

/**
 * Saves the options of the views that were changed for a folder, without the excluded ones (`save`), or removes the
 * folder's own options so that the defaults apply again (`reset`).
 */
export function storeFolderViewOptions(m: PrefsModel, folderKey: string, response: 'save' | 'reset',
    changed: Partial<Record<FolderView, Record<string, number>>>, excluded: string[]): void {
    const stored = {...m.s['dock-view-options']};
    for (const {key: view} of FOLDER_VIEWS) {
        const key = `${folderKey}:${view}`;
        const values = changed[view];
        if (response === 'reset')
            delete stored[key];
        else if (values)
            stored[key] = Object.fromEntries(Object.entries(values).filter(([name]) => !excluded.includes(name)));
    }
    m.s['dock-view-options'] = stored;
}
