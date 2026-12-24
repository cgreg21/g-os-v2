import type Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import { gioCall, folderBatches } from 'gnome-extension-framework/runtime';

/**
 * Deletes for good everything in the trash (`trash:///`). Only its direct children are deleted: GVfs removes the
 * content of a trashed folder with it, and refuses to delete a file inside.
 */
export async function emptyTrash(trash: Gio.File): Promise<void> {
    for await (const entries of folderBatches(trash, 'standard::name')) {
        for (const entry of entries)
            await gioCall(done => trash.get_child(entry.get_name()).delete_async(GLib.PRIORITY_DEFAULT, null, done),
                (file, result) => file.delete_finish(result));
    }
}
