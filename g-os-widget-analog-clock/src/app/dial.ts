import { parseColor, type Rgba } from 'gnome-extension-framework/runtime';
import type { HandAngles } from './analog-format.ts';
import type { Point } from './dial-geometry.ts';
import type { InfoKind, Reading } from './infos/readings.ts';
import type { Pen } from './pen.ts';

/** The colours of a dial, as `#rrggbb`. */
export interface Palette {
  /** Null for a faint disc of the colour of the ink, as the classic face has. */
  readonly dial: string | null;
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
  /** What is read there when the user has chosen nothing. */
  readonly info?: InfoKind;
}

export type Slots = Readonly<Partial<Record<SlotName, Slot>>>;

/** What a face draws on: its colours are its own, or the ones the user chose. */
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

export const fade = (colour: Rgba, alpha: number): Rgba => ({ ...colour, alpha: colour.alpha * alpha });

/** Black or white, whichever is read over a colour. */
export const over = ({ red, green, blue }: Rgba): Rgba => parseColor(red * 0.3 + green * 0.59 + blue * 0.11 > 0.55 ? '#15161a' : '#ffffff');

export const two = (value: number): string => String(value).padStart(2, '0');

/** A hand that widens towards its tip, as on the instruments of a cockpit. */
export function sword(pen: Pen, angle: number, length: number, width: number, colour: Rgba): void {
  const half = width / 2;
  const points: Point[] = [[-half * 0.45, 0], [-half, -length * 0.72], [0, -length], [half, -length * 0.72], [half * 0.45, 0]];
  pen.polygon(points, colour, angle);
}
