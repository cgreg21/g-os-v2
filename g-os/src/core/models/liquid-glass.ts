/** A thick glass: its rim bends the picture behind it, and catches the light. */
export interface Liquid {
  /** How far the rim bends the picture, from 0 to 1. */
  readonly strength: number;
  /** The width of the rim, in pixels. */
  readonly width: number;
  /** The light on the rim, from 0 to 1. */
  readonly shine: number;
}

/** The sides of a surface that are on an edge of the screen. */
export interface Sides {
  readonly left: boolean;
  readonly top: boolean;
  readonly right: boolean;
  readonly bottom: boolean;
}

/** At full strength, how many times the width of the rim the picture moves at the very edge. */
const REACH = 2;

/**
 * What the shader needs to bend the picture under a surface of `width` x `height`. A side on the edge of the screen has no rim, as
 * if the glass went on after it.
 */
export function lens(liquid: Liquid, width: number, height: number, touching: Sides): Record<string, number> {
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
  };
}
