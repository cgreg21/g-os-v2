import { parseColor, type Rgba } from 'gnome-extension-framework/runtime';
import { pointAt, turn, type Point } from '../dial-geometry.ts';
import { fade, HOURS, MINUTES, over, secondHand, slotsAt, sword, type Dial, type Face } from '../dial.ts';
import { drawInfos, isCovered } from '../infos/small-dial.ts';

/** The minutes along the edge, longer at the hours. */
function minuteTrack({ pen, ink, soft, tiny }: Dial, inset: number, length: number): void {
  for (const { minute, angle } of MINUTES) {
    const hour = minute % 5 === 0;
    if (tiny && !hour) continue;
    pen.mark(angle, inset, hour ? length * 1.4 : length, Math.max(hour ? 0.03 : 0.014, pen.pixels(hour ? 1.5 : 0.8)), hour ? ink : soft);
  }
}

/** The numerals along the edge; an icon only has room for one on each side. */
function numerals({ pen, ink, tiny }: Dial, inset: number, size: number, without: readonly number[] = []): void {
  for (const { hour, angle, label } of HOURS) {
    if (without.includes(hour) || (tiny && hour % 3 !== 0)) continue;
    pen.text(label, pointAt(angle, pen.edge(angle, tiny ? 0.36 : inset)), tiny ? 0.38 : size, ink);
  }
}

/** The numerals of a cockpit, a triangle at 12 and the day of the month at 3. */
export const pilot: Face = {
  palette: { dial: '#10161f', ink: '#f4f1e6', accent: '#ff7a1a' },
  slots: slotsAt(0.34, 0.2),
  draw(dial) {
    const { pen, ink, angles, now, tiny } = dial;
    minuteTrack(dial, 0.05, 0.07);
    numerals(dial, 0.31, 0.24, tiny ? [0] : [0, 3]);
    pen.polygon([[0, -0.76], [-0.1, -0.58], [0.1, -0.58]], ink);
    if (!tiny) {
      const window: Point = [0.68, 0];
      pen.pill(window, 0.27, 0.22, 0.04, ink);
      pen.text(String(now.getDate()), window, 0.17, over(ink));
    }
    drawInfos(dial, this.slots);
    sword(pen, angles.hour, 0.5, 0.14, ink);
    sword(pen, angles.minute, 0.78, 0.11, ink);
    secondHand(dial, 0.84);
  },
};

/** The hours of the day and of the night, as on the watches of the armies. */
export const field: Face = {
  palette: { dial: '#3b4231', ink: '#f1e9d2', accent: '#e8622f' },
  slots: slotsAt(0.37, 0.21),
  draw(dial) {
    const { pen, ink, soft, angles, detailed } = dial;
    minuteTrack(dial, 0.05, 0.05);
    numerals(dial, 0.26, 0.2);
    for (const { hour, angle } of HOURS) {
      const inner = pointAt(angle, pen.edge(angle, 0.5));
      if (detailed && !isCovered(dial, this.slots, inner)) pen.text(String((hour || 12) + 12), inner, 0.09, soft, false);
    }
    drawInfos(dial, this.slots);
    sword(pen, angles.hour, 0.48, 0.1, ink);
    sword(pen, angles.minute, 0.76, 0.07, ink);
    secondHand(dial, 0.84);
  },
};

/** A bezel with the minutes, and shapes that are told apart in dark water. */
export const diver: Face = {
  palette: { dial: '#06192e', ink: '#e6fbf1', accent: '#ffb000' },
  slots: slotsAt(0.33, 0.19),
  draw(dial) {
    const { pen, plate, ink, accent, angles } = dial;
    if (plate) pen.outline(0, 0.21, parseColor('#114a7c'));
    for (const { minute, angle } of MINUTES) {
      if (minute === 0 || (minute % 10 === 0 && dial.detailed) || (minute % 5 !== 0 && dial.tiny)) continue;
      pen.disc(pointAt(angle, pen.edge(angle, 0.105)), minute % 5 === 0 ? 0.026 : 0.011, fade(ink, 0.85));
    }
    if (dial.detailed) for (const minutes of [10, 20, 30, 40, 50]) pen.text(String(minutes), pointAt(turn(minutes, 60), pen.edge(turn(minutes, 60), 0.105)), 0.12, ink);
    pen.polygon([[-0.07, -0.95], [0.07, -0.95], [0, -0.83]], accent);
    for (const { hour, angle } of HOURS) {
      if (hour === 0) pen.polygon([[-0.1, -0.7], [0.1, -0.7], [0, -0.5]], ink);
      else if (hour % 3 === 0) pen.mark(angle, 0.32, 0.12, 0.09, ink, true);
      else pen.disc(pointAt(angle, pen.edge(angle, 0.36)), 0.062, ink);
    }
    drawInfos(dial, this.slots);
    for (const [angle, length, width] of [[angles.hour, 0.42, 0.13], [angles.minute, 0.68, 0.1]] as const) {
      pen.ray(angle, 0, length, width, ink);
      pen.ray(angle, 0.12, length - 0.02, width * 0.36, plate ?? over(ink));
    }
    secondHand(dial, 0.66);
    if (dial.seconds) pen.disc(pointAt(angles.second, 0.5), 0.045, accent);
  },
};

const DAYS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

/** A small dial inside the large one, with its hand. */
function counter({ pen, accent, tiny }: Dial, middle: Point, dark: Rgba, light: Rgba, parts: number, angle: number): void {
  pen.disc(middle, 0.235, dark);
  if (!tiny) for (let part = 0; part < parts; part++) pen.ray(turn(part, parts), 0.17, 0.205, Math.max(0.012, pen.pixels(0.8)), fade(light, 0.8), false, middle);
  pen.ray(angle, -0.04, 0.15, 0.028, accent, true, middle);
  pen.disc(middle, 0.024, light);
}

/** Three counters on a light dial: the seconds, the twenty-four hours and the day of the week. */
export const chronograph: Face = {
  palette: { dial: '#eceae3', ink: '#1c1e22', accent: '#d5332c' },
  slots: slotsAt(0.42, 0.235),
  draw(dial) {
    const { pen, ink, accent, angles, now, detailed, infos } = dial;
    const light = over(ink);
    minuteTrack(dial, 0.04, 0.045);
    for (const { hour, angle } of HOURS) pen.mark(angle, 0.13, hour === 0 ? 0.2 : 0.13, hour === 0 ? 0.08 : 0.05, ink);
    if (!infos.left) counter(dial, [-0.42, 0], ink, light, 12, angles.second);
    if (!infos.right) counter(dial, [0.42, 0], ink, light, 8, turn(now.getHours() * 60 + now.getMinutes(), 1440));
    const week: Point = [0, 0.42];
    if (!infos.bottom) counter(dial, week, ink, light, 0, turn(now.getDay(), 7));
    if (detailed && !infos.bottom) DAYS.forEach((day, index) => {
      const [x, y] = pointAt(turn(index, 7), 0.18);
      pen.text(day, [week[0] + x, week[1] + y], 0.065, light);
    });
    drawInfos(dial, this.slots, { ground: ink, ink: light, accent });
    sword(pen, angles.hour, 0.5, 0.1, ink);
    sword(pen, angles.minute, 0.8, 0.075, ink);
    secondHand(dial, 0.86);
  },
};

