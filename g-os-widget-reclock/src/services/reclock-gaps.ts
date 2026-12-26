/** The space between the elements. Pure TypeScript for Node tests. */
import type { FlexAlign } from './reclock-config.ts';

const PART: Readonly<Record<FlexAlign, number>> = { start: 0, center: 0.5, end: 1 };

/**
 * How far to move each element from its place in a stack without gaps, so that `gaps[i]` pixels come before element i.
 * GNOME knows no negative space, which brings two elements closer: they are moved instead. `natural` is the length of
 * the stack without gaps, `available` the room it is aligned in.
 */
export function gapShifts(gaps: readonly number[], align: FlexAlign, natural: number, available: number): number[] {
  const total = gaps.reduce((sum, gap) => sum + gap, 0);
  // A stack longer than its room starts at its beginning, whatever its alignment.
  const wanted = PART[align] * (available - natural - total);
  let shift = wanted - PART[align] * Math.max(0, available - natural);
  return gaps.map((gap) => Math.round(shift += gap));
}
