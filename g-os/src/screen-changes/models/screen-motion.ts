import type { MonitorsState } from '../../core/models/monitors-config.ts';

export interface Size {
  readonly width: number;
  readonly height: number;
}

/**
 * The quarter turns from a transform of Mutter to another one, the short way: -1, 1 or 2. The picture of before looks turned
 * by as many, clockwise, for who holds the screen upright again. 0 when there is no turn to show, or when it is also flipped.
 */
export function quarterTurns(from: number, to: number): number {
  if (from > 3 !== to > 3) return 0;
  const turns = (to - from + 4) % 4;
  return turns === 3 ? -1 : turns;
}

/** How much larger a picture has to be to leave nothing empty in a frame. */
export function coverScale(picture: Size, frame: Size): number {
  return Math.max(frame.width / picture.width, frame.height / picture.height);
}

/** Where a picture of this size is centered in a frame. */
export function centered(picture: Size, frame: Size): { x: number; y: number } {
  return { x: (frame.width - picture.width) / 2, y: (frame.height - picture.height) / 2 };
}

/** How each screen is turned, by its connector, in what `GetCurrentState` of Mutter answers. */
export function transformsOf(state: MonitorsState): Map<string, number> {
  return new Map(state.logicalMonitors.flatMap(([, , , transform, , monitors]: any[]) =>
    monitors.map(([connector]: any[]) => [connector, transform] as const)));
}
