import cairo from 'cairo';
import GLib from 'gi://GLib';
import { drawClock, type LoadedFace } from '../../app/analog-face.ts';
import type { GosWidgetContext } from 'gnome-extension-framework/runtime';
import { watchAddedFaces, type AddedFace } from './chosen-face.ts';
import { FACE_FILE, folderAt, readFace, type GioFile } from './face-files.ts';

/** Twice the size of the pictures of the preferences, for the screens with a scale. */
const SIZE = 168;
/** The hands leave the middle of the dial free, and the second hand is apart. */
const TIME = new Date(2026, 5, 24, 10, 9, 36);
const CONFIG = { face: '', shape: 'round', color: '#ffffff', 'accent-color': '#ff453a', 'show-face': true, 'show-seconds': true } as const;
const WHITE = { get_theme_node: () => ({ get_foreground_color: () => ({ red: 255, green: 255, blue: 255, alpha: 255 }) }) };

/** Draws the picture that stands for a face in the preferences. */
export function writePreview(face: LoadedFace, path: string, size = SIZE, shape: 'round' | 'square' = 'round'): void {
  const surface = new cairo.ImageSurface(cairo.Format.ARGB32, size, size);
  const context = new cairo.Context(surface);
  drawClock(face, { ...CONFIG, shape }, TIME)(context, size, size, WHITE);
  context.$dispose();
  surface.writeToPNG(path);
}

const changedAt = (file: GioFile): number => (file.query_exists(null) ? file.query_info('time::modified', 0, null).get_attribute_uint64('time::modified') : 0);

/** Draws the missing pictures of the faces the user added, where g-os looks for those a folder does not have. */
function writeMissingPreviews(faces: readonly AddedFace[]): void {
  for (const { folder: uri, picture } of faces) {
    const folder = folderAt(uri);
    if (folder.get_child('preview.png').query_exists(null)) continue;
    if (changedAt(folderAt(GLib.filename_to_uri(picture, null))) > changedAt(folder.get_child(FACE_FILE))) continue;
    try {
      const face = readFace(folder);
      GLib.mkdir_with_parents(GLib.path_get_dirname(picture), 0o755);
      writePreview(face, picture);
    } catch {
      // Its author sees what is wrong with it once it is chosen.
    }
  }
}

/** Draws them when the Shell has nothing better to do, now and each time a face is added or changed. */
export function keepPreviews(api: GosWidgetContext['api']): void {
  let source = 0;
  const cancel = () => {
    if (source) GLib.source_remove(source);
    source = 0;
  };
  api.onCleanup(cancel);
  watchAddedFaces(api, (faces) => {
    cancel();
    if (faces.length === 0) return;
    source = GLib.idle_add(GLib.PRIORITY_LOW, () => {
      source = 0;
      writeMissingPreviews(faces);
      return GLib.SOURCE_REMOVE;
    });
  });
}
