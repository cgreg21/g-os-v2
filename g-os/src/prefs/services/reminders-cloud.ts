import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import type {PrefsModel} from '../models/model.ts';

/** The terminals a command can be given to, and how. */
const TERMINALS = [['xdg-terminal-exec'], ['ptyxis', '--new-window', '--'], ['kgx', '--'], ['gnome-terminal', '--']];

/** Signs in to iCloud in a terminal: the password never goes through g-os. Without a known terminal, the command is copied. */
export function openIcloudTerminal(m: PrefsModel): void {
    const command = ['bash', `${m.path}/icloud/connect.sh`];
    const terminal = TERMINALS.find(([program]) => GLib.find_program_in_path(program!));
    try {
        if (terminal) {
            Gio.Subprocess.new([...terminal, ...command], Gio.SubprocessFlags.NONE);
            return;
        }
    } catch (error) {
        console.error('g-os: icloud terminal:', error);
    }
    m.window.get_clipboard().set(command.map(part => GLib.shell_quote(part)).join(' '));
    m.notify('Commande copiée : collez-la dans un terminal.');
}
