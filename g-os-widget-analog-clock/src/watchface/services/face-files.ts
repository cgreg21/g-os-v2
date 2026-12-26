import cairo from 'cairo';
import Gio from 'gi://Gio';
import type { LoadedFace } from '../../app/analog-face.ts';
import type { Picture } from '../../app/pen.ts';
import { compileFace, FaceError } from '../models/face.ts';

export const FACE_FILE = 'face.json';
const MOST_BYTES = { json: 256 * 1024, picture: 4 * 1024 * 1024 };
const LARGEST_PICTURE = 2048;

export interface GioFile {
  get_child(name: string): GioFile;
  get_path(): string;
  load_contents(cancellable: null): [boolean, Uint8Array, string];
  query_exists(cancellable: null): boolean;
  query_info(attributes: string, flags: number, cancellable: null): { get_size(): number; get_attribute_uint64(name: string): number };
  make_directory_with_parents(cancellable: null): boolean;
}
const files = Gio as unknown as { File: { new_for_uri(uri: string): GioFile } };

function readPicture(file: GioFile, name: string): Picture {
  if (!file.query_exists(null)) throw new FaceError([`${name} : l’image est absente du dossier`]);
  if (file.query_info('standard::size', 0, null).get_size() > MOST_BYTES.picture) throw new FaceError([`${name} : l’image dépasse 4 Mio`]);
  let picture: Picture;
  try {
    picture = cairo.ImageSurface.createFromPNG(file.get_path());
  } catch {
    throw new FaceError([`${name} : ce n’est pas une image PNG lisible`]);
  }
  if (Math.max(picture.getWidth(), picture.getHeight()) > LARGEST_PICTURE) throw new FaceError([`${name} : l’image dépasse ${LARGEST_PICTURE} pixels de côté`]);
  return picture;
}

/** Reads the folder of a face. Throws a FaceError with what is wrong with it. */
export function readFace(folder: GioFile): LoadedFace {
  const file = folder.get_child(FACE_FILE);
  if (!file.query_exists(null)) throw new FaceError([`${FACE_FILE} est absent du dossier`]);
  if (file.query_info('standard::size', 0, null).get_size() > MOST_BYTES.json) throw new FaceError([`${FACE_FILE} dépasse 256 Kio`]);
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder().decode(file.load_contents(null)[1]));
  } catch (error) {
    throw new FaceError([`${FACE_FILE} n’est pas un JSON valide : ${error instanceof Error ? error.message : String(error)}`]);
  }
  const face = compileFace(value);
  return { face, pictures: new Map(face.files.map((name) => [name, readPicture(folder.get_child(name), name)])) };
}

export const folderAt = (uri: string): GioFile => files.File.new_for_uri(uri);
