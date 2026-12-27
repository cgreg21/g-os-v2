/** The places of the pictures of a cover flow. Plain data, so they can be tested with Node. */

export interface CoverPlace {
  /** From the middle of the view to the middle of the picture. */
  readonly x: number;
  /** Around its vertical axis, in degrees. */
  readonly angle: number;
  readonly scale: number;
  /** 0 to 255. */
  readonly opacity: number;
}

const ANGLE = 58;
const SCALE = 0.84;
/** How many pictures show on each side of the one in the middle. */
export const SIDE_COVERS = 2;
/** The first picture of a side is at this distance from the middle, and the next ones that much further, for a height of 1. */
const FIRST = 0.92;
const NEXT = 0.24;
/** Left on each side, from the middle of the last picture. */
const END = 0.42;

/** The place of the picture `distance` steps after the one in the middle, or before it. */
export function coverPlace(distance: number, height: number): CoverPlace {
  if (distance === 0) return { x: 0, angle: 0, scale: 1, opacity: 255 };
  const [side, steps] = [Math.sign(distance), Math.abs(distance)];
  // Those out of sight wait where the last one is, and fade in from there.
  const shown = Math.min(steps, SIDE_COVERS + 1);
  return {
    x: Math.round(side * height * (FIRST + (shown - 1) * NEXT)),
    angle: -side * ANGLE,
    scale: SCALE,
    // Whole, or the pictures behind would show through; only the last one, with none behind it, fades away.
    opacity: steps > SIDE_COVERS ? 0 : steps === SIDE_COVERS ? 130 : 255,
  };
}

/** The width that shows every picture of both sides. */
export function coverFlowWidth(height: number): number {
  return Math.round(2 * height * (FIRST + (SIDE_COVERS - 1) * NEXT + END));
}

/** The size of a picture: as high as the view, unless it is very wide. */
export function coverSize(width: number, height: number, room: number): { width: number; height: number } {
  if (!(width > 0 && height > 0)) return { width: room, height: room };
  const scale = Math.min(room / height, room * 1.5 / width);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * The matrix, row by row, of what is seen from over the point (`x`, `y`), at a distance of `eye`. Without it turned
 * pictures would be seen from the middle of the screen, as everything is: those of one side would look larger than those
 * of the other. Written here because `perspective` of Graphene gives a wrong one.
 */
export function seenFrom(x: number, y: number, eye: number): number[] {
  return [
    1, 0, 0, 0,
    0, 1, 0, 0,
    // The depth is only used here: what comes out is flat.
    -x / eye, -y / eye, 0, -1 / eye,
    0, 0, 0, 1,
  ];
}
