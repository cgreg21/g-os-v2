import { parseColor, type Rgba } from 'gnome-extension-framework/runtime';
import type { DrawFunction } from 'gnome-extension-framework/runtime';
import { faceRadius, handAngles, type AnalogConfig } from './analog-format.ts';
import { fade, type Dial } from './dial.ts';
import { Pen, type Pictures } from './pen.ts';
import type { Face } from '../watchface/models/face.ts';

/** The St drawing area: its style has the colour of the hands. */
interface StyledArea {
  get_theme_node(): { get_foreground_color(): Rgba };
}

/** The colours of the options that leave a dial its own. */
const [OWN_INK, OWN_ACCENT] = ['#ffffff', '#ff453a'];
const SMALL = 62;
/** The largest radius of a dial that is an icon of the Dock. */
const TINY = 40;

/** A face with the pictures it draws. */
export interface LoadedFace {
  readonly face: Face;
  readonly pictures: Pictures;
}

/** The clock at a given time, with the face, the shape and the colours that were chosen. */
export function drawClock({ face, pictures }: LoadedFace, config: AnalogConfig, now: Date, infos: Dial['infos'] = {}): DrawFunction {
  const angles = handAngles({ hours: now.getHours(), minutes: now.getMinutes(), seconds: now.getSeconds() });
  const accent = parseColor(config['accent-color'] === OWN_ACCENT ? face.palette.accent : config['accent-color']);

  return (context, width, height, area) => {
    const radius = faceRadius(width, height);
    const plate = config['show-face'] && face.palette.dial ? parseColor(face.palette.dial) : null;
    const { red, green, blue, alpha } = (area as StyledArea).get_theme_node().get_foreground_color();
    // Over a dial of its own colour the ink is the one of the dial; over the wallpaper it can follow what is under it.
    const ink = plate && config.color === OWN_INK ? parseColor(face.palette.ink) : { red: red / 255, green: green / 255, blue: blue / 255, alpha: alpha / 255 };
    const pen = new Pen(context, config.shape === 'square', width / 2, height / 2, radius, pictures);
    const dial: Dial = { pen, plate, ink, soft: fade(ink, 0.6), accent, now, angles, seconds: config['show-seconds'], detailed: radius >= SMALL, tiny: radius < TINY, infos: radius < TINY ? {} : infos };
    if (plate) pen.plate(0, plate);
    if (config['show-face'] && !plate) pen.plate(0, fade(ink, 0.1));
    if (config['show-face'] && face.background) pen.background(face.background);
    face.draw(dial);
    if (config['show-face']) pen.outline(0, pen.pixels(1), fade(ink, 0.16));
    pen.end();
  };
}
