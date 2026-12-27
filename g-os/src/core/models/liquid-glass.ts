/** A thick glass: its rim bends the picture behind it, and catches the light. */
export interface Liquid {
  /** How far the rim bends the picture, from 0 to 1. */
  readonly strength: number;
  /** The width of the rim, in pixels. */
  readonly width: number;
  /** The light on the rim, from 0 to 1. */
  readonly shine: number;
  /** How much of the blur of a surface its glass keeps, from 0 to 1. */
  readonly blur: number;
}

/** The sides of a surface that are on an edge of the screen. */
export interface Sides {
  readonly left: boolean;
  readonly top: boolean;
  readonly right: boolean;
  readonly bottom: boolean;
}

/** The smaller side of a surface, in pixels: up to the first it is a bar or a button, from the second on a page that is read. */
const SMALL = 60;
const LARGE = 400;
/** How many times more blur a large surface keeps than a small one. */
const READING = 2;

/**
 * The radius of the blur behind a surface whose smaller side is `side`. A liquid glass is nearly clear: with the whole blur, its
 * rim, which bends the picture and has to show it, looks like a frame around a frosted pane. But a large surface has texts
 * all over what is behind it: it keeps more of the blur, and never more than a flat glass.
 */
export function glassRadius(radius: number, liquid: Liquid | null, side: number): number {
  if (!liquid || radius <= 0) return radius;
  const large = Math.min(1, Math.max(0, (side - SMALL) / (LARGE - SMALL)));
  return Math.min(radius, Math.max(1, radius * liquid.blur * (1 + (READING - 1) * large)));
}

/** The softest the rim gets, in pixels, and its part of the blur of the centre. */
const SOFTEST = 3;
const SOFTNESS = 0.4;

/** At full strength, how many times the width of the rim the picture moves at the very edge. */
const REACH = 2;

/**
 * What the shader needs to bend the picture under a surface of `width` x `height`. A side on the edge of the screen has no rim, as
 * if the glass went on after it. `radius` is the one of the blur in the centre.
 */
export function lens(liquid: Liquid, width: number, height: number, touching: Sides, radius: number): Record<string, number> {
  const rim = Math.max(0, Math.min(liquid.width, width / 2, height / 2));
  return {
    lens_left: touching.left ? -2 * rim : 0,
    lens_top: touching.top ? -2 * rim : 0,
    lens_right: width + (touching.right ? 2 * rim : 0),
    lens_bottom: height + (touching.bottom ? 2 * rim : 0),
    lens_rim: Math.max(rim, 0.0001),
    // The picture comes from the inside of the surface: never from further than its middle.
    lens_bend: Math.min(rim * REACH * liquid.strength, width / 2, height / 2),
    lens_shine: liquid.shine,
    lens_soft: Math.min(SOFTEST, radius * SOFTNESS),
  };
}

/** The rim of a letter, as a part of the height of its line: a stroke is thin, and keeps a flat middle. */
const STROKE = 0.03;

/** What the shader needs to cut letters in a thick glass, for lines of this height. */
export function letterLens(liquid: Liquid, lineHeight: number, radius: number): Record<'lens_rim' | 'lens_bend' | 'lens_shine' | 'lens_soft', number> {
  const rim = Math.max(0.5, Math.min(liquid.width, lineHeight * STROKE));
  return { lens_rim: rim, lens_bend: rim * REACH * liquid.strength, lens_shine: liquid.shine, lens_soft: Math.min(SOFTEST, radius * SOFTNESS, rim) };
}
