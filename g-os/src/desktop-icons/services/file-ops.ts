import St from 'gi://St';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as ModalDialog from 'resource:///org/gnome/shell/ui/modalDialog.js';
import {openLocation} from '../../core/services/apps.ts';
import {errorMessage} from 'gnome-extension-framework/runtime';
import type {DesktopItem} from './items.ts';
import {fillFileNameForm} from '../components/file-name-form.ts';

/** Wraps a Gio `_async`/`_finish` pair in a promise. */
function call<T>(start: (done: (source: any, result: Gio.AsyncResult) => void) => void, finish: (source: any, result: Gio.AsyncResult) => T): Promise<T> {
    return new Promise((resolve, reject) => start((source, result) => {
        try { resolve(finish(source, result)); } catch (error) { reject(error); }
    }));
}

/** Opens an item; a removable volume that is not mounted is mounted first. */
export function openDesktopItem(item: DesktopItem): void {
    if (item.volume && !item.mount) {
        item.volume.mount(Gio.MountMountFlags.NONE, null, null, (volume: any, result) => {
            try {
                volume.mount_finish(result);
                const location = volume.get_mount()?.get_default_location();
                if (location)
                    openLocation(location.get_uri());
            } catch (error) {
                Main.notifyError('Impossible de monter le périphérique', errorMessage(error));
            }
        });
        return;
    }
    if (item.uri)
        openLocation(item.uri);
}

/** Asks the file manager (org.freedesktop.FileManager1) to show the items or their properties. */
export function fileManagerCall(method: 'ShowItems' | 'ShowItemProperties', uris: string[]): void {
    Gio.DBus.session.call('org.freedesktop.FileManager1', '/org/freedesktop/FileManager1',
        'org.freedesktop.FileManager1', method, new GLib.Variant('(ass)', [uris, '']), null,
        Gio.DBusCallFlags.NONE, -1, null, (connection: any, result) => {
            try { connection.call_finish(result); }
            catch (error) { Main.notifyError('Gestionnaire de fichiers indisponible', errorMessage(error)); }
        });
}

/** Puts the items on the clipboard in the format Files uses, so they can be pasted there too. */
export function copyDesktopItems(items: DesktopItem[], cut: boolean): void {
    const bytes = new GLib.Bytes(new TextEncoder().encode(`${cut ? 'cut' : 'copy'}\n${items.map(item => item.uri).join('\n')}`));
    St.Clipboard.get_default().set_content(St.ClipboardType.CLIPBOARD, 'x-special/gnome-copied-files', bytes);
}

async function copyFile(source: Gio.File, target: Gio.File): Promise<void> {
    const info = await call<Gio.FileInfo>(done => source.query_info_async('standard::type',
        Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, GLib.PRIORITY_DEFAULT, null, done), (file, result) => file.query_info_finish(result));
    if (info.get_file_type() !== Gio.FileType.DIRECTORY) {
        await call(done => source.copy_async(target, Gio.FileCopyFlags.NOFOLLOW_SYMLINKS, GLib.PRIORITY_DEFAULT, null, null, done),
            (file, result) => file.copy_finish(result));
        return;
    }
    await call(done => target.make_directory_async(GLib.PRIORITY_DEFAULT, null, done), (file, result) => file.make_directory_finish(result));
    const enumerator = await call<Gio.FileEnumerator>(done => source.enumerate_children_async('standard::name',
        Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, GLib.PRIORITY_DEFAULT, null, done), (file, result) => file.enumerate_children_finish(result));
    try {
        while (true) {
            const entries = await call<Gio.FileInfo[]>(done => enumerator.next_files_async(64, GLib.PRIORITY_DEFAULT, null, done),
                (file, result) => file.next_files_finish(result));
            if (!entries.length)
                break;
            for (const entry of entries)
                await copyFile(source.get_child(entry.get_name()), target.get_child(entry.get_name()));
        }
    } finally {
        await new Promise<void>(resolve => enumerator.close_async(GLib.PRIORITY_DEFAULT, null, (file: any, result) => {
            try { file.close_finish(result); } catch {}
            resolve();
        }));
    }
}

/** Pastes the files on the clipboard (copied or cut, from g-os or Files) into a folder. */
export async function pasteDesktopItems(uri: string, onChanged: () => void): Promise<void> {
    const clipboard = St.Clipboard.get_default();
    const text = await new Promise<string | null>(resolve => clipboard.get_content(St.ClipboardType.CLIPBOARD,
        'x-special/gnome-copied-files', (_source, content) => resolve(content ? new TextDecoder().decode(content.get_data()!) : null)));
    if (!text)
        return;
    const [operation, ...lines] = text.split('\n');
    if (!['copy', 'cut'].includes(operation))
        return;
    const cut = operation === 'cut';
    const folder = Gio.File.new_for_uri(uri);
    try {
        for (const sourceUri of lines.filter(value => value && GLib.Uri.parse_scheme(value))) {
            const source = Gio.File.new_for_uri(sourceUri);
            const target = folder.get_child(source.get_basename()!);
            if (target.equal(source) || folder.has_prefix(source))
                throw new Error('Impossible de coller un dossier à l’intérieur de lui-même');
            if (cut)
                await call(done => source.move_async(target, Gio.FileCopyFlags.NONE, GLib.PRIORITY_DEFAULT, null, null, done),
                    (file, result) => file.move_finish(result));
            else
                await copyFile(source, target);
        }
        if (cut)
            clipboard.set_text(St.ClipboardType.CLIPBOARD, '');
        onChanged();
    } catch (error) { Main.notifyError('Impossible de coller les éléments', errorMessage(error)); }
}

export async function trashDesktopItems(items: DesktopItem[], onChanged: () => void): Promise<void> {
    try {
        for (const item of items)
            await call(done => Gio.File.new_for_uri(item.uri!).trash_async(GLib.PRIORITY_DEFAULT, null, done),
                (file, result) => file.trash_finish(result));
        onChanged();
    } catch (error) { Main.notifyError('Impossible de déplacer vers la corbeille', errorMessage(error)); }
}

export function unmountDesktopItem(mount: Gio.Mount, eject: boolean): void {
    const callback = (source: any, result: Gio.AsyncResult) => {
        try { eject ? source.eject_with_operation_finish(result) : source.unmount_with_operation_finish(result); }
        catch (error) { Main.notifyError('Impossible de déconnecter le périphérique', errorMessage(error)); }
    };
    if (eject)
        mount.eject_with_operation(Gio.MountUnmountFlags.NONE, null, null, callback);
    else
        mount.unmount_with_operation(Gio.MountUnmountFlags.NONE, null, null, callback);
}

/**
 * Asks for a file name, to rename an item or, with `createDirectory`, to create a folder in `item.uri`.
 * Returns the dialog, so the caller can close it when the desktop icons stop.
 */
export function promptFileName(item: Pick<DesktopItem, 'uri' | 'name' | 'createDirectory'>, onChanged: () => void): ModalDialog.ModalDialog {
    const dialog = new ModalDialog.ModalDialog();
    let open = true;
    const form = fillFileNameForm(dialog.contentLayout, {title: item.createDirectory ? 'Nouveau dossier' : 'Renommer', name: item.name});
    const entry = form.entry;
    const apply = () => {
        const name = entry.get_text();
        if (!name || name === '.' || name === '..' || name.includes('/')) {
            form.error.set('Nom de fichier invalide');
            return;
        }
        if (!item.createDirectory && name === item.name) {
            dialog.close();
            return;
        }
        const complete = (file: any, result: Gio.AsyncResult) => {
            try {
                if (item.createDirectory)
                    file.make_directory_finish(result);
                else
                    file.set_display_name_finish(result);
                if (open)
                    dialog.close();
                onChanged();
            } catch (error) {
                if (open)
                    form.error.set(errorMessage(error));
            }
        };
        const file = Gio.File.new_for_uri(item.uri!);
        if (item.createDirectory)
            file.get_child(name).make_directory_async(GLib.PRIORITY_DEFAULT, null, complete);
        else
            file.set_display_name_async(name, GLib.PRIORITY_DEFAULT, null, complete);
    };
    dialog.setButtons([{label: 'Annuler', action: () => dialog.close(), key: Clutter.KEY_Escape},
        {label: item.createDirectory ? 'Créer' : 'Renommer', action: apply, default: true}]);
    entry.clutter_text.connect('activate', apply);
    dialog.setInitialKeyFocus(entry);
    dialog.connect('closed' as any, () => { open = false; });
    dialog.open();
    return dialog;
}
