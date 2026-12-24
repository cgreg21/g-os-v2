/** What a blur costs, for one choice of `blur-quality`. */
export interface BackdropQuality {
  /** How many pixels of the screen, along each side, make one pixel of the blur. */
  readonly reduction: number;
  /** How often a blur follows what the windows behind it draw, in milliseconds. */
  readonly period: number;
  /** How long a blur is kept without looking at what else is behind it, in milliseconds. */
  readonly keep: number;
}

/** The choices of `blur-quality`: light, balanced and high. */
const QUALITIES: readonly BackdropQuality[] = [
  { reduction: 4, period: 150, keep: 250 },
  { reduction: 2, period: 80, keep: 150 },
  { reduction: 1, period: 50, keep: 100 },
];

export const backdropQuality = (choice: number): BackdropQuality => QUALITIES[choice] ?? QUALITIES[1]!;

/** The size of the blur of `pixels` of the screen: at least one pixel, and never short of the last ones. */
export const reducedSize = (pixels: number, reduction: number): number => Math.max(1, Math.ceil(pixels / reduction));
