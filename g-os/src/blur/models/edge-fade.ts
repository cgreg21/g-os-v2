import type { Area } from '../../core/models/backdrop-areas.ts';

/** The edge of the screen that a progressive blur starts from. */
export type Edge = 'top' | 'bottom' | 'left' | 'right';

/** How a blur appears across its surface: `x * point.x + y * point.y + offset`, from 0 (sharp) to 1 (blurred). */
export interface Ramp {
  readonly x: number;
  readonly y: number;
  readonly offset: number;
}

export interface FadeStep {
  readonly area: Area;
  readonly radius: number;
  readonly ramp: Ramp;
}

/**
 * The strength and the place of each blur, from the far one to the one at the edge. One blur that only fades out would show the
 * sharp picture through the blurred one: here the picture is already a little blurred where the next blur begins.
 */
const STEPS = [
  { radius: 0.2, start: 0, end: 0.35 },
  { radius: 0.45, start: 0.2, end: 0.65 },
  { radius: 0.9, start: 0.45, end: 1 },
] as const;

/** The part of `area` between its edge and `depth`. */
function along(area: Area, edge: Edge, depth: number): Area {
  const { x, y, width, height } = area;
  if (edge === 'top') return { x, y, width, height: depth };
  if (edge === 'bottom') return { x, y: y + height - depth, width, height: depth };
  return { x: edge === 'left' ? x : x + width - depth, y, width: depth, height };
}

/** From 0 on the side away from the edge to 1 after `length`, in a surface of `depth`. */
function rampFrom(edge: Edge, depth: number, length: number): Ramp {
  const slope = 1 / length;
  if (edge === 'top') return { x: 0, y: -slope, offset: depth * slope };
  if (edge === 'left') return { x: -slope, y: 0, offset: depth * slope };
  return edge === 'bottom' ? { x: 0, y: slope, offset: 0 } : { x: slope, y: 0, offset: 0 };
}

/**
 * The blurs that make a progressive one: `radius` at the edge of the screen, nothing at `reach` after the strip that the bar or
 * the Dock takes there.
 */
export function fadeSteps(strip: Area, edge: Edge, radius: number, reach: number): FadeStep[] {
  const depth = (edge === 'top' || edge === 'bottom' ? strip.height : strip.width) + reach;
  if (!(depth >= 1)) return [];
  // The strip already touches its edge: it only grows towards the middle of the screen.
  const whole = edge === 'bottom' ? { ...strip, y: strip.y - reach, height: depth }
    : edge === 'right' ? { ...strip, x: strip.x - reach, width: depth } : strip;
  return STEPS.map((step) => {
    const own = Math.round(depth * (1 - step.start));
    return { area: along(whole, edge, own), radius: Math.max(1, radius * step.radius), ramp: rampFrom(edge, own, Math.max(1, depth * (step.end - step.start))) };
  });
}
