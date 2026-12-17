import Gdk from 'gi://Gdk?version=4.0';
import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import {Component, input} from 'gnome-extension-framework/runtime';
import {folderViewOptions, readAppFolders, writeAppFolders} from '../../common/models/app-folders.ts';
import {editAppFolder, saveAppFolder} from './app-folder-dialog.ts';
import {editFolderViewOptions} from './folder-options-dialog.ts';
import type {PrefsModel} from '../models/model.ts';
import type {FolderView} from './view-options.ts';

/** Combo index of a stored view: 0 default, 1 stack, 2 grid. */
const viewIndex = (value: number | undefined) => value === 0 || value === 1 ? value + 1 : 0;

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

/** The folders page: folders and smart stacks of the Dock, application folders and default view options. */
@Component({selector: 'g-os-folders-page', templateUrl: './folders-page.gtpl'})
export class FoldersPage {
    readonly m = input.required<PrefsModel>();
    readonly stacks = [
        {key: 'dock-smart-recent', view: 'smart:recent', title: 'Fichiers récemment ouverts',
            subtitle: 'Historique local récent de GNOME (XBEL), uniquement si « remember-recent-files » est activé. Seuls les fichiers locaux existants, réguliers, non cachés et non privés sont affichés.'},
        {key: 'dock-smart-downloads', view: 'smart:downloads', title: 'Téléchargements récents',
            subtitle: 'Fichiers visibles et terminés du dossier Téléchargements XDG, sans sous-dossiers, modifiés pendant la période choisie.'},
    ];

    /** Called by prefs.ts with the page: dropped folders join the Dock, dropped .desktop files make an application folder. */
    attach(page: Gtk.Widget): void {
        const drop = Gtk.DropTarget.new(Gdk.FileList.$gtype, Gdk.DragAction.COPY);
        drop.connect('drop', (_target, value: any) => {
            const files = (value as Gdk.FileList).get_files();
            const apps = files.filter(file => file.get_basename()?.endsWith('.desktop'))
                .map(file => GioUnix.DesktopAppInfo.new_from_filename(file.get_path()!)?.get_id())
                .filter((appId): appId is string => Boolean(appId));
            if (apps.length > 0)
                return saveAppFolder(this.m(), {id: GLib.uuid_string_random(), name: 'Applications', apps: [...new Set(apps)], icon: '', view: -1});
            if (!this.m().writable('dock-folders'))
                return false;
            folderUris(files).then(uris => {
                this.m().s['dock-folders'] = [...new Set([...this.m().s['dock-folders'], ...uris])];
            }).catch(() => {});
            return true;
        });
        page.add_controller(drop);
    }

    private views(): Record<string, number> {
        return this.m().s['dock-folder-views'];
    }

    folders(): {uri: string; name: string; view: number}[] {
        const views = this.views();
        return (this.m().s['dock-folders'] as string[]).map(uri =>
            ({uri, name: Gio.File.new_for_uri(uri).get_basename() || uri, view: viewIndex(views[uri])}));
    }

    viewOf(key: string): number {
        return viewIndex(this.views()[key]);
    }

    /** Stores the view chosen in a combo (index 0 removes the folder's own choice). */
    setView(key: string, index: number): void {
        if (!this.m().writable('dock-folder-views') || index === this.viewOf(key))
            return;
        const {[key]: _previous, ...others} = this.views();
        this.m().s['dock-folder-views'] = index === 0 ? others : {...others, [key]: index - 1};
    }

    stackEditable(key: string, optionsKey: string): boolean {
        return this.m().s[key] && this.m().s['show-dock'] && this.m().writable(optionsKey);
    }

    removeFolder(uri: string): void {
        this.m().s['dock-folders'] = (this.m().s['dock-folders'] as string[]).filter(folder => folder !== uri);
    }

    addFolder(): void {
        new Gtk.FileDialog({title: 'Ajouter un dossier au Dock'}).select_folder(this.m().window, null, (source: any, result) => {
            try {
                const uri = source.select_folder_finish(result).get_uri();
                if (!this.m().s['dock-folders'].includes(uri))
                    this.m().s['dock-folders'] = [...this.m().s['dock-folders'], uri];
            } catch {
                // Closing the chooser leaves the folder list unchanged.
            }
        });
    }

    appFolders() {
        this.m().s['dock-app-folders'];
        return readAppFolders(this.m().settings);
    }

    editAppFolder(id: string | null): void {
        editAppFolder(this.m(), id);
    }

    dissolve(id: string): void {
        writeAppFolders(this.m().settings, readAppFolders(this.m().settings).filter(folder => folder.id !== id));
    }

    options(folderKey: string, title: string, isFileFolder: boolean, excluded: string[]): void {
        editFolderViewOptions(this.m(), folderKey, title, isFileFolder, excluded);
    }

    defaults(view: FolderView): () => Record<string, number> {
        return () => {
            this.m().s['dock-view-options'];
            return folderViewOptions(this.m().settings as any, view);
        };
    }

    saveDefault(view: FolderView): (key: string, value: number) => void {
        return (key, value) => {
            if (!this.m().writable('dock-view-options'))
                return;
            const stored = this.m().s['dock-view-options'];
            this.m().s['dock-view-options'] = {...stored, [view]: {...stored[view], [key]: value}};
        };
    }
}
