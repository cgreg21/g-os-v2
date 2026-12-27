/** The places of the items of a folder opened as a fan or as an arc. Plain data, so they can be tested with Node. */

export interface Place {
  /** Its middle, from the left and the top of the spread. */
  readonly x: number;
  readonly y: number;
  /** How much it leans, in degrees. */
  readonly angle: number;
}

/** How far a fan goes sideways at most, for its height, and how much its last item leans. */
const FAN_REACH = 0.36;
const FAN_ANGLE = 14;

/** How far sideways a fan of `height` goes, for a bend from 0 to 100. */
export function fanReach(height: number, bend: number): number {
  return Math.round(height * FAN_REACH * bend / 100);
}

/**
 * How far each row of a fan is from the first one over the Dock, and how much it leans. From top to bottom, as the rows
 * of a pile: the last one is over the icon of the Dock.
 */
export function fanRows(count: number, height: number, bend: number): { shift: number; angle: number }[] {
  const reach = fanReach(height, bend);
  return Array.from({ length: count }, (_row, index) => {
    const up = count > 1 ? 1 - index / (count - 1) : 0;
    return { shift: Math.round(reach * up ** 2), angle: FAN_ANGLE * up * bend / 100 };
  });
}

export interface ArcRoom {
  /** From the middle of the Dock icon to what the arc may not cross. */
  readonly left: number;
  readonly right: number;
  readonly up: number;
}

export interface Arc {
  readonly places: readonly Place[];
  readonly width: number;
  readonly height: number;
  /** The middle of the Dock icon, along the width. */
  readonly centre: number;
}

/** An arc goes down to this angle on each side, from its top. */
const ARC_HALF = 80 * Math.PI / 180;

/**
 * Items of `size` around the Dock icon, on the smallest circle where they have `gap` between them. Close to an edge of
 * the screen the arc turns away from it. Null when there is no room for that many.
 */
export function arcLayout(count: number, size: number, gap: number, room: ArcRoom): Arc | null {
  const reach = (side: number, radius: number) =>
    Math.min(ARC_HALF, Math.asin(Math.min(1, Math.max(0, side - size / 2) / radius)));
  for (let radius = size * 1.7; radius + size / 2 <= room.up; radius += 4) {
    const step = 2 * Math.asin(Math.min(1, (size + gap) / (2 * radius)));
    const [left, right] = [reach(room.left, radius), reach(room.right, radius)];
    const spread = step * (count - 1);
    if (spread > left + right) continue;
    const first = Math.min(Math.max(-spread / 2, -left), right - spread);
    const points = Array.from({ length: count }, (_item, index) => {
      const angle = first + index * step;
      return { x: radius * Math.sin(angle), y: -radius * Math.cos(angle) };
    });
    const [minX, maxX] = [Math.min(0, ...points.map(({ x }) => x)) - size / 2, Math.max(0, ...points.map(({ x }) => x)) + size / 2];
    const [minY, maxY] = [Math.min(...points.map(({ y }) => y)) - size / 2, Math.max(...points.map(({ y }) => y)) + size / 2];
    return {
      places: points.map(({ x, y }) => ({ x: Math.round(x - minX), y: Math.round(y - minY), angle: 0 })),
      width: Math.ceil(maxX - minX), height: Math.ceil(maxY - minY), centre: -minX,
    };
  }
  return null;
}

/** The arc of the most items there is room for, up to `count`. */
export function largestArc(count: number, size: number, gap: number, room: ArcRoom): Arc | null {
  for (let shown = count; shown > 0; shown--) {
    const arc = arcLayout(shown, size, gap, room);
    if (arc) return arc;
  }
  return null;
}
