import GLib from 'gi://GLib';

const LOADER = 'nautilus/extensions-4/libnautilus-python.so';

/** The help of a setting that Files carries out: what it does, or what has to be installed first. */
export function filesExtensionHelp(text: string): string {
    return ['lib64', 'lib'].some(folder => GLib.file_test(`/usr/${folder}/${LOADER}`, GLib.FileTest.EXISTS))
        ? `${text} Un changement prend effet quand Fichiers redémarre.`
        : 'Il faut d’abord installer nautilus-python : sudo dnf install nautilus-python';
}
