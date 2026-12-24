import { parseColor, type Rgba } from 'gnome-extension-framework/runtime';
import { turn, type Point } from '../dial-geometry.ts';
import { fade, SLOTS, type Dial, type Slot } from '../dial.ts';
import { drawGlyph } from './glyphs.ts';
import type { Reading } from './readings.ts';

export interface SmallColours {
  /** Under the small dial. */
  readonly ground: Rgba;
  readonly ink: Rgba;
  readonly accent: Rgba;
}

const ALERT = parseColor('#ff453a');
/** Under this radius, in pixels, there is no room for a glyph. */
const ROOMY = 17;
/** The gauge starts and ends beside the bottom, where its glyph is. */
const [FROM, TO] = [turn(-3.9, 12), turn(3.9, 12)];

/** The height of a text that has to fit across a part of the small dial. */
const fitted = (text: string, largest: number, room: number): number => Math.min(largest, room / (text.length * 0.6));

function drawReading({ pen }: Dial, { middle: [x, y], radius }: Slot, { glyph, text, level, alert }: Reading, { ground, ink, accent }: SmallColours): void {
  const roomy = radius / pen.pixels(1) >= ROOMY;
  const lit = alert ? ALERT : accent;
  const at = (down: number): Point => [x, y + down * radius];
  pen.disc([x, y], radius, ground);
  if (level === undefined) {
    if (roomy) drawGlyph(pen, glyph, at(-0.38), radius * 0.56, lit);
    pen.text(text, at(roomy ? 0.3 : 0), fitted(text, radius * (roomy ? 0.66 : 0.9), radius * 1.6), ink);
    return;
  }
  const width = radius * 0.13;
  const end = roomy ? [FROM, TO] as const : [0, Math.PI * 2] as const;
  pen.arc([x, y], radius * 0.82, width, fade(ink, 0.22), end[0], end[1]);
  if (level > 0.01) pen.arc([x, y], radius * 0.82, width, lit, end[0], end[0] + (end[1] - end[0]) * Math.min(1, level));
  pen.text(text, at(roomy ? -0.06 : 0), fitted(text, radius * (roomy ? 0.66 : 0.76), radius * 1.25), ink);
  if (roomy) drawGlyph(pen, glyph, at(0.66), radius * 0.4, fade(ink, 0.85));
}

/** The small dials the user asked for. A face draws them over its marks and under its hands. */
export function drawInfos(dial: Dial, slots: Partial<Record<string, Slot>>, colours: SmallColours = { ground: fade(dial.ink, 0.1), ink: dial.ink, accent: dial.accent }): void {
  for (const name of SLOTS) {
    const [slot, reading] = [slots[name], dial.infos[name]];
    if (slot && reading) drawReading(dial, slot, reading, colours);
  }
}

/** Whether a point of the dial is under one of the small dials. */
export function isCovered({ infos }: Dial, slots: Partial<Record<string, Slot>>, [x, y]: Point): boolean {
  return SLOTS.some((name) => {
    const slot = infos[name] && slots[name];
    return slot && Math.hypot(x - slot.middle[0], y - slot.middle[1]) < slot.radius * 1.2;
  });
}
