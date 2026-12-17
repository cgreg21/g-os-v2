import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Gtk from 'gi://Gtk';
import {Component, effect, input, signal} from 'gnome-extension-framework/runtime';
import {readAppFolders, writeAppFolders, type AppFolder} from '../../common/models/app-folders.ts';
import type {PrefsModel} from '../models/model.ts';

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

/** The content of the folder dialog: name, opening view, icon and applications. */
@Component({selector: 'g-os-app-folder-form', templateUrl: './app-folder-dialog.gtpl'})
export class AppFolderForm {
    readonly m = input.required<PrefsModel>();
    readonly folder = input.required<AppFolder>();
    readonly name = signal('');
    readonly view = signal(0);
    readonly icon = signal('');
    readonly query = signal('');
    readonly selected = new Set<string>();
    readonly apps = Gio.AppInfo.get_all().filter(info => info.get_id()?.endsWith('.desktop') && info.should_show())
        .sort((first, second) => first.get_display_name().localeCompare(second.get_display_name()))
        .map(info => ({id: info.get_id()!, name: info.get_display_name(), search: info.get_display_name().toLocaleLowerCase(),
            icon: info.get_icon()}));

    onInit(): void {
        this.name.set(this.folder().name);
        this.view.set(this.folder().view + 1);
        this.icon.set(this.folder().icon);
        for (const id of this.folder().apps)
            this.selected.add(id);
    }

    toggle(id: string, active: boolean): void {
        if (active)
            this.selected.add(id);
        else
            this.selected.delete(id);
    }

    chooseIcon(): void {
        const filter = new Gtk.FileFilter({name: 'Images'});
        filter.add_mime_type('image/*');
        new Gtk.FileDialog({title: 'Icône du dossier', default_filter: filter}).open(this.m().window, null, (source: any, result) => {
            try {
                this.icon.set(source.open_finish(result).get_uri());
            } catch {}
        });
    }

    result(): AppFolder {
        return {id: this.folder().id, name: this.name.get().trim(), apps: [...this.selected], icon: this.icon.get(), view: this.view.get() - 1};
    }
}

/** Creates (no `id`) or edits an application folder of the Dock. */
export function editAppFolder(m: PrefsModel, id: string | null): void {
    if (!m.writable('dock-app-folders'))
        return;
    const existing = readAppFolders(m.settings).find(folder => folder.id === id);
    if (id && !existing)
        return;
    const folder = existing ?? {id: GLib.uuid_string_random(), name: 'Applications', apps: [], icon: '', view: -1};
    const form = m.mount(AppFolderForm, {m, folder});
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
