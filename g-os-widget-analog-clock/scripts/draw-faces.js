// Draws every face with the code of the widget, one PNG each: the pictures of the preferences.
// gjs -m scripts/draw-faces.js <folder> [size] [round|square] [plain] [infos]  (after `npm run build`)
import cairo from 'cairo';
import GLib from 'gi://GLib';
import System from 'system';

const [folder, size = '132', shape = 'round'] = ARGV;
const plain = ARGV.includes('plain');
const here = GLib.path_get_dirname(GLib.filename_from_uri(import.meta.url)[0]);
const { drawClock } = await import(`file://${here}/../dist/app/analog-face.js`);
const { FACES } = await import(`file://${here}/../dist/app/faces/index.js`);
const { batteryReading, eventReading, useReading, weatherReading } = await import(`file://${here}/../dist/app/infos/readings.js`);
const time = new Date(2026, 5, 24, 10, 9, 36);
/** Demonstration data. */
const infos = ARGV.includes('infos') ? {
  top: weatherReading({ icon: 'weather-few-clouds', temperature: 18, condition: 'Éclaircies' }), left: batteryReading(76, false), right: useReading('cpu', 0.32),
  bottom: eventReading({ title: 'Réunion', start: new Date(2026, 5, 24, 14, 30) }, time),
} : {};
const white = { get_theme_node: () => ({ get_foreground_color: () => ({ red: 255, green: 255, blue: 255, alpha: 255 }) }) };
const side = Number(size);
for (const face of Object.keys(FACES)) {
  const surface = new cairo.ImageSurface(cairo.Format.ARGB32, side, side);
  const context = new cairo.Context(surface);
  drawClock({ face, shape, color: '#ffffff', 'accent-color': '#ff453a', 'show-face': !plain, 'show-seconds': true },
    time, infos)(context, side, side, white);
  context.$dispose();
  surface.writeToPNG(`${folder}/${face}${shape === 'square' ? '-square' : ''}.png`);
}
System.exit(0);
