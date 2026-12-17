import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {Component, input} from 'gnome-extension-framework/runtime';
import {readAppFolders} from '../../common/models/app-folders.ts';
import {editAppFolder} from '../services/app-folders.ts';
import {editFolderViewOptions, viewIndex} from '../services/folder-options.ts';
import {acceptDroppedFiles, chooseDockFolder, defaultViewOptions, dissolveAppFolder, dropTargetFor, removeDockFolder, saveDefaultViewOption, setFolderView} from '../services/folders-settings.ts';
import type {PrefsModel} from '../models/model.ts';
import type {FolderView} from './view-options.ts';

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
    /** Called by prefs.ts with the page: dropped folders join the Dock, dropped .desktop files make an application folder. */
    attach(page: Gtk.Widget): void {
        dropTargetFor(this.m(), page);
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
    /** Stores the view chosen in a combo (index 0 removes the folder's own choice). */
    setView(key: string, index: number): void {
        setFolderView(this.m(), key, index);
    }

    stackEditable(key: string, optionsKey: string): boolean {
        return this.m().s[key] && this.m().s['show-dock'] && this.m().writable(optionsKey);
    }

    removeFolder(uri: string): void {
        removeDockFolder(this.m(), uri);
    }

    addFolder(): void {
        chooseDockFolder(this.m());
    }

    appFolders() {
        this.m().s['dock-app-folders'];
        return readAppFolders(this.m().settings);
    }

    editAppFolder(id: string | null): void {
        editAppFolder(this.m(), id);
    }

    dissolve(id: string): void {
        dissolveAppFolder(this.m(), id);
    }

    options(folderKey: string, title: string, isFileFolder: boolean, excluded: string[]): void {
        editFolderViewOptions(this.m(), folderKey, title, isFileFolder, excluded);
    }

    defaults(view: FolderView): () => Record<string, number> {
        return () => defaultViewOptions(this.m(), view);
    }

    saveDefault(view: FolderView): (key: string, value: number) => void {
        return (key, value) => saveDefaultViewOption(this.m(), view, key, value);
    }
}
