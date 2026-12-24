import Gtk from 'gi://Gtk';
import type {PrefsModel} from '../models/model.ts';

/** Asks for a folder; nothing happens when the user cancels. */
export function chooseFolder(m: PrefsModel, title: string, chosen: (uri: string) => void): void {
    new Gtk.FileDialog({title}).select_folder(m.window, null, (dialog: any, result) => {
        let uri: string;
        try {
            uri = dialog.select_folder_finish(result).get_uri();
        } catch {
            return;
        }
        chosen(uri);
    });
}
