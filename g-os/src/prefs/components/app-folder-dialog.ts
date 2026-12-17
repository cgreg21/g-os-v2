import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {Component, input, signal} from 'gnome-extension-framework/runtime';
import type {AppFolder} from '../../common/models/app-folders.ts';
import type {PrefsModel} from '../models/model.ts';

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
