import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {checkPackage} from '../../widget-system/models/store.ts';
import {GioFileSystem} from '../../widget-system/services/gio-file-system.ts';
import type {WidgetManifest} from '../../widget-system/models/contract.ts';
import type {CatalogEntry} from '../../widget-system/models/catalog.ts';
import {errorMessage} from 'gnome-extension-framework/runtime';
import type {WidgetManagerModel} from '../models/widget-manager-model.ts';

type Notify = (message: string) => void;

function confirm(parent: Gtk.Widget, heading: string, body: string, action: [string, string], destructive: boolean, onConfirm: () => void): void {
    const dialog = new Adw.AlertDialog({heading, body, default_response: 'cancel', close_response: 'cancel'});
    dialog.add_response('cancel', 'Annuler');
    dialog.add_response(...action);
    if (destructive)
        dialog.set_response_appearance(action[0], Adw.ResponseAppearance.DESTRUCTIVE);
    dialog.connect('response', (_alert, response) => {
        if (response === action[0])
            onConfirm();
    });
    dialog.present(parent);
}

/** Asks for a widget folder, checks the package, asks for trust, then installs it in the user store. */
export function importWidget(parent: Gtk.Window, model: WidgetManagerModel, notify: Notify, done: () => void): void {
    new Gtk.FileDialog({title: 'Importer un dossier de widget'}).select_folder(parent, null, async (source: any, result) => {
        let folder: string;
        let manifest: WidgetManifest;
        try {
            folder = (source.select_folder_finish(result) as Gio.File).get_path()!;
        } catch {
            return;
        }
        try {
            manifest = checkPackage(new GioFileSystem(), folder);
        } catch (error) {
            notify(errorMessage(error));
            return;
        }
        confirm(parent, 'Faire confiance a ce widget ?',
            `Les widgets JavaScript utilisent vos droits. Importez uniquement des paquets de confiance.\n${folder}`,
            ['import', 'Importer'], false, () => {
                try {
                    model.userStore.install(folder);
                    model.catalogChanged();
                    notify(`${manifest.name} ${manifest.version} importe`);
                    done();
                } catch (error) {
                    notify(errorMessage(error));
                }
            });
    });
}

/**
 * Removes a widget installed by the user. When g-os bundles the same widget, its bundled version takes over
 * and the instances stay; otherwise they are removed too.
 */
export function uninstallWidget(parent: Gtk.Widget, model: WidgetManagerModel, entry: CatalogEntry, notify: Notify, done: () => void): void {
    confirm(parent, `Désinstaller ${entry.manifest.name}\u00a0?`, 'Le paquet importé sera retiré. Sans version fournie avec g-os, ses instances aussi.',
        ['remove', 'Désinstaller'], true, () => {
            try {
                model.userStore.uninstall(entry.manifest.id);
                model.catalogChanged();
                if (!model.entry(entry.manifest.id))
                    model.write(model.instances().filter(instance => instance.widget !== entry.manifest.id));
                done();
            } catch (error) {
                notify(errorMessage(error));
            }
        });
}
