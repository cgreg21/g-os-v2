import Adw from 'gi://Adw';
import GLib from 'gi://GLib';
import {effect} from 'gnome-extension-framework/runtime';
import {DEFAULT_FOLDER_PRESENTATION, readAppFolders, writeAppFolders, type AppFolder} from '../../common/models/app-folders.ts';
import type {PrefsModel} from '../models/model.ts';
import {AppFolderForm} from '../components/app-folder-dialog.ts';
import {FORM_WIDTH} from './page-width.ts';

/** Saves a folder; an application belongs to one folder only, so it leaves the others. */
export function saveAppFolder(m: PrefsModel, folder: AppFolder): boolean {
    const folders = readAppFolders(m.settings);
    const members = new Set(folder.apps);
    for (const item of folders)
        item.apps = item.apps.filter(id => !members.has(id));
    const index = folders.findIndex(item => item.id === folder.id);
    if (index >= 0)
        folders[index] = folder;
    else
        folders.push(folder);
    return writeAppFolders(m.settings, folders);
}

/** Creates (no `id`) or edits an application folder of the Dock. */
export function editAppFolder(m: PrefsModel, id: string | null): void {
    if (!m.writable('dock-app-folders'))
        return;
    const existing = readAppFolders(m.settings).find(folder => folder.id === id);
    if (id && !existing)
        return;
    const folder = existing ?? {id: GLib.uuid_string_random(), name: 'Applications', apps: [], icon: '', view: -1, presentation: {...DEFAULT_FOLDER_PRESENTATION}};
    const form = m.mount(AppFolderForm, {m, folder});
    form.view.node.set_size_request(FORM_WIDTH, -1);
    const dialog = new Adw.AlertDialog({heading: existing ? 'Modifier le dossier' : 'Nouveau dossier d’applications',
        extra_child: form.view.node, default_response: 'save', close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    dialog.add_response('save', existing ? 'Enregistrer' : 'Créer');
    dialog.set_response_appearance('save', Adw.ResponseAppearance.SUGGESTED);
    const stop = effect(() => dialog.set_response_enabled('save', form.instance.name.get().trim().length > 0));
    dialog.connect('response', (_alert, response) => {
        const result = form.instance.result();
        if (response === 'save' && result.name)
            saveAppFolder(m, result);
    });
    dialog.connect('closed', () => {
        stop();
        form.destroy();
    });
    dialog.present(m.window);
}
