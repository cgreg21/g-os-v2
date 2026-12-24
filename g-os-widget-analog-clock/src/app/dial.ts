import { parseColor, type Rgba } from 'gnome-extension-framework/runtime';
import type { HandAngles } from './analog-format.ts';
import { turn, type Point } from './dial-geometry.ts';
import type { Reading } from './infos/readings.ts';
import type { Pen } from './pen.ts';

/** The colours of a dial, as `#rrggbb`. */
export interface Palette {
  readonly dial: string;
  /** The numbers, the marks and the hands. */
  readonly ink: string;
  readonly accent: string;
}

export const SLOTS = ['top', 'left', 'right', 'bottom'] as const;
export type SlotName = typeof SLOTS[number];

/** Where a face has room for a small dial. */
export interface Slot {
  readonly middle: Point;
  readonly radius: number;
}

export type Slots = Readonly<Partial<Record<SlotName, Slot>>>;

/** What a face draws with: its colours, or the ones the user chose. */
export interface Dial {
  readonly pen: Pen;
  /** Null when only the hands and the marks are wanted. */
  readonly plate: Rgba | null;
  readonly ink: Rgba;
  /** The ink, for what comes second. */
  readonly soft: Rgba;
  readonly accent: Rgba;
  readonly now: Date;
  readonly angles: HandAngles;
  readonly seconds: boolean;
  /** Whether the small texts can be read at this size. */
  readonly detailed: boolean;
  /** Whether the dial is as small as an icon: only what is large can be told apart. */
  readonly tiny: boolean;
  /** What the user wants to read in the slots of the face. */
  readonly infos: Readonly<Partial<Record<SlotName, Reading>>>;
}

/** A slot on each side of the centre, or only on some. */
export function slotsAt(distance: number, radius: number, names: readonly SlotName[] = SLOTS): Slots {
  const middles: Record<SlotName, Point> = { top: [0, -distance], left: [-distance, 0], right: [distance, 0], bottom: [0, distance] };
  return Object.fromEntries(names.map((name) => [name, { middle: middles[name], radius }]));
}

export interface Face {
  readonly palette: Palette;
  readonly slots: Slots;
  draw(dial: Dial): void;
}

export const fade = (colour: Rgba, alpha: number): Rgba => ({ ...colour, alpha: colour.alpha * alpha });

/** Black or white, whichever is read over a colour. */
export const over = ({ red, green, blue }: Rgba): Rgba => parseColor(red * 0.3 + green * 0.59 + blue * 0.11 > 0.55 ? '#15161a' : '#ffffff');

export const HOURS = Array.from({ length: 12 }, (_, hour) => ({ hour, angle: turn(hour, 12), label: String(hour || 12) }));
export const MINUTES = Array.from({ length: 60 }, (_, minute) => ({ minute, angle: turn(minute, 60) }));

export const two = (value: number): string => String(value).padStart(2, '0');

/** A hand that widens towards its tip, as on the instruments of a cockpit. */
export function sword(pen: Pen, angle: number, length: number, width: number, colour: Rgba): void {
  const half = width / 2;
  const points: Point[] = [[-half * 0.45, 0], [-half, -length * 0.72], [0, -length], [half, -length * 0.72], [half * 0.45, 0]];
  pen.polygon(points, colour, angle);
}

/** The second hand: a thin line with a counterweight, then the axis. */
export function secondHand({ pen, ink, accent, angles, seconds }: Dial, length: number, width = 0.022): void {
  pen.disc([0, 0], 0.08, ink);
  if (seconds) pen.ray(angles.second, -0.2, length, Math.max(width, pen.pixels(1)), accent);
  pen.disc([0, 0], 0.05, accent);
}
