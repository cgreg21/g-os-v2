import { parseColor } from 'gnome-extension-framework/runtime';
import { moonOutline, moonPhase, pointAt, type Point } from '../dial-geometry.ts';
import { fade, HOURS, MINUTES, secondHand, slotsAt, type Face } from '../dial.ts';
import { drawInfos } from '../infos/small-dial.ts';

/** The clock of the first versions: bars at the hours, dots at the minutes, on a faint disc. */
export const classic: Face = {
  palette: { dial: '', ink: '#ffffff', accent: '#ff453a' },
  slots: slotsAt(0.42, 0.23),
  draw(dial) {
    const { pen, ink, accent, angles, seconds, tiny } = dial;
    for (const { minute, angle } of MINUTES) {
      if (minute % 5 === 0) pen.mark(angle, 0.04, 0.16, Math.max(0.05, pen.pixels(1)), fade(ink, 0.95));
      else if (!tiny) pen.disc(pointAt(angle, pen.edge(angle, 0.1)), Math.max(0.018, pen.pixels(0.8)), fade(ink, 0.55));
    }
    drawInfos(dial, this.slots);
    pen.ray(angles.hour, 0, 0.5, Math.max(0.07, pen.pixels(1)), ink);
    pen.ray(angles.minute, 0, 0.8, Math.max(0.045, pen.pixels(1)), ink);
    if (seconds) pen.ray(angles.second, 0, 0.9, Math.max(0.02, pen.pixels(1)), accent);
    pen.disc([0, 0], 0.05, ink);
  },
};

/** Four thin marks, two thin hands, and a dot that goes around with the seconds. */
export const minimal: Face = {
  palette: { dial: '#f4f0e7', ink: '#25231f', accent: '#cc5a3f' },
  slots: slotsAt(0.44, 0.24),
  draw(dial) {
    const { pen, ink, accent, angles, seconds } = dial;
    for (const { hour, angle } of HOURS) if (hour % 3 === 0) pen.mark(angle, 0.12, 0.12, Math.max(0.018, pen.pixels(1)), fade(ink, 0.7), true);
    drawInfos(dial, this.slots);
    pen.ray(angles.hour, 0, 0.44, Math.max(0.045, pen.pixels(1.5)), ink);
    pen.ray(angles.minute, 0, 0.72, Math.max(0.028, pen.pixels(1.2)), ink);
    pen.disc([0, 0], 0.045, ink);
    if (seconds) pen.disc(pointAt(angles.second, pen.edge(angles.second, 0.18)), 0.04, accent);
  },
};

const STARS: readonly Point[] = [[-0.52, -0.34], [-0.3, -0.58], [0.2, -0.5], [0.5, -0.28], [-0.62, 0.1], [0.62, 0.16], [-0.44, 0.5], [0.46, 0.52], [0.06, -0.26], [-0.18, -0.12]];

/** The moon as it is tonight, under golden hands: it keeps its place at the bottom. */
export const moon: Face = {
  palette: { dial: '#0f1537', ink: '#ecc97c', accent: '#f6ecd2' },
  slots: slotsAt(0.42, 0.22, ['top', 'left', 'right']),
  draw(dial) {
    const { pen, ink, angles, now } = dial;
    const light = parseColor('#f6ecd2');
    STARS.forEach((star, index) => pen.disc(star, Math.max(index % 3 === 0 ? 0.014 : 0.009, pen.pixels(0.6)), fade(light, 0.7)));
    const middle: Point = [0, 0.4];
    const size = 0.26;
    pen.disc(middle, size, fade(light, 0.14));
    pen.polygon(moonOutline(moonPhase(now)).map(([x, y]): Point => [x * size, y * size]), light, 0, middle);
    for (const { hour, angle } of HOURS) pen.mark(angle, 0.07, hour % 3 === 0 ? 0.14 : 0.08, Math.max(0.022, pen.pixels(1)), ink, true);
    drawInfos(dial, this.slots);
    pen.ray(angles.hour, 0, 0.48, 0.055, ink);
    pen.ray(angles.minute, 0, 0.76, 0.038, ink);
    secondHand(dial, 0.82, 0.014);
  },
};
