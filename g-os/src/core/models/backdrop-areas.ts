export type Area = { x: number; y: number; width: number; height: number };

export function intersects(first: Area, second: Area): boolean {
  return first.x < second.x + second.width && second.x < first.x + first.width &&
    first.y < second.y + second.height && second.y < first.y + first.height;
}

/** The surface that two areas share. */
export function overlap(first: Area, second: Area): number {
  return Math.max(0, Math.min(first.x + first.width, second.x + second.width) - Math.max(first.x, second.x))
    * Math.max(0, Math.min(first.y + first.height, second.y + second.height) - Math.max(first.y, second.y));
}

/**
 * The areas that `changed` selects, plus every area linked to them by an overlap, directly or through others.
 * `reaches` tells whether a change of the first one matters to the second.
 */
export function linkedAreas<Key>(areas: ReadonlyMap<Key, Area>, changed: (key: Key, area: Area) => boolean,
  reaches: (from: Key, to: Key) => boolean = () => true): Map<Key, Area> {
  const linked = new Map<Key, Area>();
  const pending = [...areas].filter(([key, area]) => changed(key, area));
  for (let entry = pending.pop(); entry; entry = pending.pop()) {
    const [key, area] = entry;
    if (linked.has(key)) continue;
    linked.set(key, area);
    pending.push(...[...areas].filter(([other, otherArea]) => !linked.has(other) && reaches(key, other) && intersects(area, otherArea)));
  }
  return linked;
}

/** Where a framebuffer shows the stage: its scale, and the point of the stage at its corner. */
export interface StageView {
  readonly scale: number;
  readonly originX: number;
  readonly originY: number;
}

/** The whole units of the stage that cover `pixels` of a framebuffer, without going past its edges. */
export function logicalArea(pixels: Area, framebuffer: { width: number; height: number }, { scale, originX, originY }: StageView): Area {
  const x = Math.floor(pixels.x / scale);
  const y = Math.floor(pixels.y / scale);
  const right = Math.min(Math.round(framebuffer.width / scale), Math.ceil((pixels.x + pixels.width) / scale));
  const bottom = Math.min(Math.round(framebuffer.height / scale), Math.ceil((pixels.y + pixels.height) / scale));
  return { x: originX + x, y: originY + y, width: right - x, height: bottom - y };
}
