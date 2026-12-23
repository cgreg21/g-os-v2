import GLib from 'gi://GLib';

/** The files of /proc and /sys are in memory: they are read at once. */
export function readText(path: string): string {
  try {
    return new TextDecoder().decode(GLib.file_get_contents(path)[1]);
  } catch {
    return '';
  }
}
