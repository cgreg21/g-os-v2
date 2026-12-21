export type Area = { x: number; y: number; width: number; height: number };

export function intersects(first: Area, second: Area): boolean {
  return first.x < second.x + second.width && second.x < first.x + first.width &&
    first.y < second.y + second.height && second.y < first.y + first.height;
}

/** The areas that `changed` selects, plus every area linked to them by an overlap, directly or through others. */
export function linkedAreas<Key>(areas: ReadonlyMap<Key, Area>, changed: (key: Key, area: Area) => boolean): Map<Key, Area> {
  const linked = new Map<Key, Area>();
  const pending = [...areas].filter(([key, area]) => changed(key, area));
  for (let entry = pending.pop(); entry; entry = pending.pop()) {
    const [key, area] = entry;
    if (linked.has(key)) continue;
    linked.set(key, area);
    pending.push(...[...areas].filter(([other, otherArea]) => !linked.has(other) && intersects(area, otherArea)));
  }
  return linked;
}
