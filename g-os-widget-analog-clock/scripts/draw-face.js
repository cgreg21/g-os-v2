// The part of face.mjs that runs in GJS: draw-face.js <count> <folder>… [<picture> [size] [square]]
import Gio from 'gi://Gio';
import System from 'system';
import { readFace } from '../dist/watchface/services/face-files.js';
import { writePreview } from '../dist/watchface/services/face-preview.js';

const [count, ...rest] = ARGV;
const folders = rest.slice(0, Number(count));
const [picture, size, shape] = rest.slice(Number(count));
let wrong = 0;
for (const path of folders) {
  try {
    const face = readFace(Gio.File.new_for_path(path));
    writePreview(face, picture ?? `${path}/preview.png`, Number(size) || undefined, shape === 'square' ? 'square' : 'round');
    print(`✔ ${face.face.name} — ${picture ?? `${path}/preview.png`}`);
  } catch (error) {
    wrong++;
    printerr(`✘ ${path}\n  - ${(error.problems ?? [error.message]).join('\n  - ')}`);
  }
}
System.exit(wrong > 0 ? 1 : 0);
