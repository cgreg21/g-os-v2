import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import type { Launcher } from '../../common/models/launchers.ts';
import { gioCall } from 'gnome-extension-framework/runtime';
import { readBookmarks } from '../models/typed-actions.ts';

const { DIRECTORY_DESKTOP, DIRECTORY_DOCUMENTS, DIRECTORY_DOWNLOAD, DIRECTORY_MUSIC, DIRECTORY_PICTURES, DIRECTORY_VIDEOS } = GLib.UserDirectory;
const PERSONAL = [DIRECTORY_DOCUMENTS, DIRECTORY_DOWNLOAD, DIRECTORY_PICTURES, DIRECTORY_MUSIC, DIRECTORY_VIDEOS, DIRECTORY_DESKTOP];

const folder = (target: string, name = '', icon = ''): Launcher => ({ kind: 'folder', target, name, icon });
const uriOf = (path: string): string => Gio.File.new_for_path(path).get_uri();

/** The favourites of Files; none when there is no such file. */
async function favourites(): Promise<Launcher[]> {
  const file = Gio.File.new_for_path(GLib.build_filenamev([GLib.get_user_config_dir(), 'gtk-3.0', 'bookmarks']));
  try {
    const contents = await gioCall<Uint8Array>((done) => file.load_contents_async(null, done), (source, result) => source.load_contents_finish(result)[1]);
    return readBookmarks(new TextDecoder().decode(contents)).map(({ target, name }) => folder(target, name));
  } catch {
    return [];
  }
}

/** The personal folders, the trash, then the favourites of Files, once each. A folder of the session that is not set is the home. */
export async function userFolders(): Promise<Launcher[]> {
  const home = GLib.get_home_dir();
  const personal = PERSONAL.map((directory) => GLib.get_user_special_dir(directory)).filter((path): path is string => Boolean(path) && path !== home);
  const all = [folder(uriOf(home), 'Dossier personnel'), ...personal.map((path) => folder(uriOf(path))), folder('trash:///', 'Corbeille', 'user-trash'), ...await favourites()];
  return [...new Map(all.map((one) => [one.target.replace(/(?<=[^/])\/$/, ''), one] as const).reverse()).values()].reverse();
}
