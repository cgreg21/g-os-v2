import {readAppFolders, writeAppFolders} from '../../common/models/app-folders.ts';

/** What leaving the Dock does to an item: the change to apply, and whether the item is deleted or switched off. */
export interface DockRemoval {
    kind: 'delete' | 'disable';
    run: () => void;
}

/**
 * The removal an item gets when it is dropped outside the Dock, or null when the item stays.
 * Applications are unpinned, Dock folders and application folders are taken out, and shortcuts, stacks and
 * widgets are switched off (a widget keeps its configuration).
 */
export function dockRemovalFor(host: any, button: any): DockRemoval | null {
    const settings = host._settings;
    const writable = (key: string) => settings.is_writable(key);
    const disable = (key: string): DockRemoval | null =>
        writable(key) ? {kind: 'disable', run: () => settings.set_boolean(key, false)} : null;

    if (button.app) {
        const id = button.app.get_id();
        if (!host._favorites.isFavorite(id) || !global.settings.is_writable('favorite-apps'))
            return null;
        return {kind: 'delete', run: () => host._favorites.removeFavorite(id)};
    }
    if (button.widgetInstance) {
        const id = button.widgetInstance.id;
        return writable('widget-instances')
            ? {kind: 'disable', run: () => host._instances.update(id, {enabled: false})}
            : null;
    }
    const key: string | undefined = button.dockFocusKey;
    if (!key)
        return null;
    if (key.startsWith('folder:')) {
        const uri = key.slice('folder:'.length);
        return writable('dock-folders')
            ? {kind: 'delete', run: () => settings.set_strv('dock-folders', settings.get_strv('dock-folders').filter((value: string) => value !== uri))}
            : null;
    }
    if (key.startsWith('app-folder:')) {
        const id = key.slice('app-folder:'.length);
        return writable('dock-app-folders')
            ? {kind: 'delete', run: () => writeAppFolders(settings, readAppFolders(settings).filter(folder => folder.id !== id))}
            : null;
    }
    if (key === 'smart:recent')
        return disable('dock-smart-recent');
    if (key === 'smart:downloads')
        return disable('dock-smart-downloads');
    if (key.startsWith('shortcut:') && button.dockSetting)
        return disable(button.dockSetting);
    return null;
}

/** Whether a stage point lies outside the Dock, with a small margin so that a drop at its edge still counts inside. */
export function isOutsideDock(screen: any, [x, y]: [number, number], margin = 8): boolean {
    const [left, top] = screen.dock.get_transformed_position();
    const [width, height] = screen.dock.get_transformed_size();
    return x < left - margin || x > left + width + margin || y < top - margin || y > top + height + margin;
}
