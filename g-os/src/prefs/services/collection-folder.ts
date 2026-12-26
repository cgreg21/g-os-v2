import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import type {Collection} from '../../widget-system/models/collections.ts';
import {collectionRoots} from '../../widget-system/services/paths.ts';
import {GioFileSystem} from '../../widget-system/services/gio-file-system.ts';

/** Opens the folder where the user adds choices to an option: one folder for each. */
export function openCollection({folder}: Collection): void {
    const path = `${collectionRoots().data}/${folder}`;
    new GioFileSystem().makeDirectory(path);
    new Gtk.FileLauncher({file: Gio.File.new_for_path(path)}).launch(null, null, null);
}
