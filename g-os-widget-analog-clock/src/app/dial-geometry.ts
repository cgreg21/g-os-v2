/** The geometry of the dials, in shares of their half side: 0 is the centre, 1 the edge. Kept apart from Cairo so it can be tested with Node. */

const CORNER = 0.42;
/** The corners of what is drawn far inside a square dial stay soft. */
const LEAST_CORNER = 0.14;

/** How far the edge of the dial is from its centre at an angle clockwise from 12 o'clock, `inset` inside the edge. */
export function edgeDistance(square: boolean, clockwise: number, inset = 0): number {
  const half = Math.max(0, 1 - inset);
  if (!square) return half;
  const corner = Math.min(half, cornerRadius(inset));
  const [x, y] = [Math.abs(Math.sin(clockwise)), Math.abs(Math.cos(clockwise))];
  const distance = half / Math.max(x, y);
  const flat = half - corner;
  if (distance * Math.min(x, y) <= flat) return distance;
  // The ray leaves through a rounded corner, a quarter of a circle around (flat, flat).
  const along = flat * (x + y);
  return along + Math.sqrt(Math.max(0, along * along - 2 * flat * flat + corner * corner));
}

/** The radius of the corners of a square dial, `inset` inside its edge. */
export const cornerRadius = (inset: number): number => Math.max(LEAST_CORNER, CORNER - inset);

export type Point = readonly [x: number, y: number];

/** Where an angle clockwise from 12 o'clock leads, at a distance from the centre; y goes down. */
export const pointAt = (clockwise: number, distance: number): Point => [Math.sin(clockwise) * distance, -Math.cos(clockwise) * distance];

/** The angle of the n-th of `count` parts of a turn. */
export const turn = (part: number, count: number): number => (part / count) * Math.PI * 2;

const LUNATION = 29.530588853;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

/** The phase of the moon: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. */
export function moonPhase(now: Date): number {
  const age = (now.getTime() - NEW_MOON) / 86_400_000 / LUNATION;
  return age - Math.floor(age);
}

/** The outline of the lit part of a moon of radius 1, as seen from the northern hemisphere. */
export function moonOutline(phase: number, steps = 24): Point[] {
  const side = phase < 0.5 ? 1 : -1;
  const terminator = Math.cos(phase * Math.PI * 2) * side;
  const heights = Array.from({ length: steps + 1 }, (_, step) => -Math.PI / 2 + (step / steps) * Math.PI);
  return [
    ...heights.map((t): Point => [side * Math.cos(t), Math.sin(t)]),
    ...[...heights].reverse().map((t): Point => [terminator * Math.cos(t), Math.sin(t)]),
  ];
}
