import type {PrefsModel} from './model.ts';
import type {FolderView} from '../components/view-options.ts';

const VIEWS: FolderView[] = ['pile', 'grille'];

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
