import Adw from 'gi://Adw';
import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import {DEFAULT_FOLDER_PRESENTATION, folderViewOptions, readAppFolders, writeAppFolders} from '../../common/models/app-folders.ts';
import type {PrefsModel} from '../models/model.ts';
import type {FolderView} from '../components/view-options.ts';
import {saveAppFolder} from './app-folders.ts';
import {viewIndex} from './folder-options.ts';

/** The URIs of the dropped folders (other files are ignored). */
async function folderUris(files: Gio.File[]): Promise<string[]> {
    const uris = await Promise.all(files.map(file => new Promise<string | null>(resolve => {
        file.query_info_async('standard::type', Gio.FileQueryInfoFlags.NONE, 0, null, (source: any, result) => {
            try {
                resolve(source.query_info_finish(result).get_file_type() === Gio.FileType.DIRECTORY ? file.get_uri() : null);
            } catch {
                resolve(null);
            }
        });
    })));
    return uris.filter((uri): uri is string => uri !== null);
}

/**
 * Handles dropped files: `.desktop` files make an application folder, dropped folders join the Dock.
 * Returns whether the drop was accepted.
 */
export function acceptDroppedFiles(m: PrefsModel, files: Gio.File[]): boolean {
    const apps = files.filter(file => file.get_basename()?.endsWith('.desktop'))
        .map(file => GioUnix.DesktopAppInfo.new_from_filename(file.get_path()!)?.get_id())
        .filter((appId): appId is string => Boolean(appId));
    if (apps.length > 0)
        return saveAppFolder(m, {id: GLib.uuid_string_random(), name: 'Applications', apps: [...new Set(apps)], icon: '', view: -1, presentation: {...DEFAULT_FOLDER_PRESENTATION}});
    if (!m.writable('dock-folders'))
        return false;
    folderUris(files).then(uris => {
        m.s['dock-folders'] = [...new Set([...m.s['dock-folders'], ...uris])];
    }).catch(() => {});
    return true;
}

/** Gives a Gtk drop target to a page: a drop is handled by `acceptDroppedFiles`. */
export function dropTargetFor(m: PrefsModel, page: Gtk.Widget): void {
    const drop = Gtk.DropTarget.new(Gdk.FileList.$gtype, Gdk.DragAction.COPY);
    drop.connect('drop', (_target, value: any) => acceptDroppedFiles(m, (value as Gdk.FileList).get_files()));
    page.add_controller(drop);
}

export function dockFolderViews(m: PrefsModel): Record<string, number> {
    return m.s['dock-folder-views'];
}

/** Stores the view chosen in a combo (index 0 removes the folder's own choice). */
export function setFolderView(m: PrefsModel, key: string, index: number): void {
    if (!m.writable('dock-folder-views') || index === viewIndex(dockFolderViews(m)[key]))
        return;
    const {[key]: _previous, ...others} = dockFolderViews(m);
    m.s['dock-folder-views'] = index === 0 ? others : {...others, [key]: index - 1};
}

/** The name of a folder from its URI, for a message: the last part of its path. */
function folderName(uri: string): string {
    const last = uri.replace(/\/+$/, '').split('/').pop() ?? uri;
    try {
        return decodeURIComponent(last);
    } catch {
        return last;
    }
}

/**
 * Shows a toast with an Undo button for a removal. Removing is not confirmed by a dialog: the user can put the item
 * back, as the HIG asks for destructive actions (undo, or a confirmation).
 */
function offerUndo(m: PrefsModel, title: string, undo: () => void): void {
    const toast = new Adw.Toast({title, button_label: 'Annuler'});
    toast.connect('button-clicked', () => undo());
    m.window.add_toast(toast);
}

/** Removes a folder from the Dock; the undo puts it back at its place. */
export function removeDockFolder(m: PrefsModel, uri: string): void {
    const folders = m.s['dock-folders'] as string[];
    const index = folders.indexOf(uri);
    if (index < 0)
        return;
    m.s['dock-folders'] = folders.filter(folder => folder !== uri);
    offerUndo(m, `Dossier « ${folderName(uri)} » retiré du Dock`, () => {
        const current = [...(m.s['dock-folders'] as string[])];
        if (!current.includes(uri))
            current.splice(Math.min(index, current.length), 0, uri);
        m.s['dock-folders'] = current;
    });
}

/** Asks for a folder and adds it to the Dock, unless it is there already. */
export function chooseDockFolder(m: PrefsModel): void {
    new Gtk.FileDialog({title: 'Ajouter un dossier au Dock'}).select_folder(m.window, null, (source: any, result) => {
        try {
            const uri = source.select_folder_finish(result).get_uri();
            if (!m.s['dock-folders'].includes(uri))
                m.s['dock-folders'] = [...m.s['dock-folders'], uri];
        } catch {
            // Closing the chooser leaves the folder list unchanged.
        }
    });
}

/** Dissolves an application folder; the undo gives it back at its place, with its applications. */
export function dissolveAppFolder(m: PrefsModel, id: string): void {
    const folders = readAppFolders(m.settings);
    const index = folders.findIndex(folder => folder.id === id);
    if (index < 0)
        return;
    const removed = folders[index]!;
    writeAppFolders(m.settings, folders.filter(folder => folder.id !== id));
    offerUndo(m, `Dossier « ${removed.name} » dissous`, () => {
        const current = readAppFolders(m.settings);
        if (current.some(folder => folder.id === id))
            return;
        current.splice(Math.min(index, current.length), 0, removed);
        writeAppFolders(m.settings, current);
    });
}

/** The default options of a view, as the dialogs and the page show them. */
export function defaultViewOptions(m: PrefsModel, view: FolderView): Record<string, number> {
    m.s['dock-view-options'];
    return folderViewOptions(m.settings as any, view);
}

/** Stores one default option of a view, unless the setting is not writable. */
export function saveDefaultViewOption(m: PrefsModel, view: FolderView, key: string, value: number): void {
    if (!m.writable('dock-view-options'))
        return;
    const stored = m.s['dock-view-options'];
    m.s['dock-view-options'] = {...stored, [view]: {...stored[view], [key]: value}};
}
