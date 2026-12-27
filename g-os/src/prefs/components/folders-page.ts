import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {Component, input} from 'gnome-extension-framework/runtime';
import {readAppFolders} from '../../common/models/app-folders.ts';
import {FOLDER_VIEWS, type FolderView} from '../../common/models/folder-views.ts';
import {editAppFolder} from '../services/app-folders.ts';
import {editFolderViewOptions, viewIndex} from '../services/folder-options.ts';
import {filesExtensionHelp} from '../services/files-extension.ts';
import {chooseDockFolder, defaultViewOptions, dissolveAppFolder, dropTargetFor, removeDockFolder, saveDefaultViewOption, setFolderView} from '../services/folders-settings.ts';
import {stringList} from '../services/host.ts';
import type {PrefsModel} from '../models/model.ts';

/** The folders page: folders and smart stacks of the Dock, application folders and default view options. */
@Component({selector: 'g-os-folders-page', templateUrl: './folders-page.gtpl'})
export class FoldersPage {
    readonly m = input.required<PrefsModel>();
    readonly menuHelp = filesExtensionHelp('Par un clic droit sur un dossier.');
    readonly viewList = FOLDER_VIEWS;
    readonly allViews = stringList(FOLDER_VIEWS.map(({title}) => title));
    readonly views = stringList(['Par défaut', ...FOLDER_VIEWS.map(({title}) => title)]);
    readonly stacks = [
        {key: 'dock-smart-recent', view: 'smart:recent', title: 'Fichiers récemment ouverts',
            viewTitle: 'Affichage des fichiers récents', subtitle: 'D’après l’historique de GNOME, s’il est activé dans Confidentialité.'},
        {key: 'dock-smart-downloads', view: 'smart:downloads', title: 'Téléchargements récents',
            viewTitle: 'Affichage des téléchargements', subtitle: 'Les fichiers du dossier Téléchargements, sans ses sous-dossiers.'},
    ];

    /** Called by prefs.ts with the page: dropped folders join the Dock, dropped .desktop files make an application folder. */
    attach(page: Gtk.Widget): void {
        dropTargetFor(this.m(), page);
    }

    private chosenViews(): Record<string, number> {
        return this.m().s['dock-folder-views'];
    }

    folders(): {uri: string; name: string; view: number}[] {
        const views = this.chosenViews();
        return (this.m().s['dock-folders'] as string[]).map(uri =>
            ({uri, name: Gio.File.new_for_uri(uri).get_basename() || uri, view: viewIndex(views[uri])}));
    }

    viewOf(key: string): number {
        return viewIndex(this.chosenViews()[key]);
    }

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
