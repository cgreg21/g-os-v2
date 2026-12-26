import { clamp } from 'gnome-extension-framework/runtime';
import { anchorFraction, anchorPoint, storeAnchorPoint, type Anchor, type Rect } from './desktop-geometry.ts';
import { cellSize, widgetGridPlacement, type WidgetInstance } from './instances.ts';

/**
 * Where the desktop widgets go when their screen changes (resolution, scale, rotation, a bar that takes some room).
 * A widget remembers the size of the work area it was put on. On another one, its anchor point keeps its place in
 * proportion. Nothing is saved then: with its first work area back, each widget is exactly where it was.
 */

interface Size { readonly width: number; readonly height: number }

const relativeTo = ({ width, height }: Size) => ({ x: 0, y: 0, width, height });

/** The whole number of cells nearest to a distance; the smaller one from halfway. */
const wholeCells = (distance: number, cell: number): number => Math.sign(distance) * Math.ceil(Math.abs(distance) / cell - 0.5) * cell;

/**
 * Where a widget starts along one side of the new area. It stays against the edge it was against (one cell at most) and
 * in the middle if it was there. Otherwise its anchor point, at `fraction` of its length, keeps its place in proportion.
 * It moves by whole cells from the line it is measured from, the edge or the middle: the lines of widgets stay straight,
 * and a small change of the area moves nothing.
 */
function equivalentStart(start: number, length: number, room: number, fraction: number, newLength: number, newRoom: number, cell: number): number {
  const free = Math.max(0, newRoom - newLength);
  const after = room - start - length;
  if (Math.abs(start - after) <= 1) return Math.round(free / 2);
  if (Math.min(start, after) <= cell) return start < after ? Math.min(start, free) : Math.max(0, free - after);
  const distance = start + fraction * length - fraction * room;
  const next = distance + wholeCells(distance * newRoom / room - distance, cell);
  return clamp(Math.round(fraction * newRoom + next - fraction * newLength), 0, free);
}

/** The rectangle of a widget, relative to its area, once the area goes from one size to another. */
export function equivalentRect(rect: Rect, from: Size, to: Size, anchor: Anchor, cell: number): Rect {
  const [fx, fy] = anchorFraction(anchor);
  const width = Math.min(to.width, rect.width);
  const height = Math.min(to.height, rect.height);
  return {
    x: from.width === to.width ? rect.x : equivalentStart(rect.x, rect.width, from.width, fx, width, to.width, cell),
    y: from.height === to.height ? rect.y : equivalentStart(rect.y, rect.height, from.height, fy, height, to.height, cell),
    width, height,
  };
}

const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The free place nearest to `rect` among those that touch the others; `rect` itself when the area is full. */
function nearestFree(rect: Rect, others: readonly Rect[], { width, height }: Size): Rect {
  const inside = (value: number, most: number): boolean => value >= 0 && value <= most;
  const xs = [rect.x, ...others.flatMap((one) => [one.x - rect.width, one.x + one.width])].filter((x) => inside(x, width - rect.width));
  const ys = [rect.y, ...others.flatMap((one) => [one.y - rect.height, one.y + one.height])].filter((y) => inside(y, height - rect.height));
  let best = rect;
  let nearest = Infinity;
  for (const x of xs) {
    for (const y of ys) {
      const distance = Math.hypot(x - rect.x, y - rect.y);
      const place = { ...rect, x, y };
      if (distance >= nearest || others.some((other) => overlap(place, other))) continue;
      best = place;
      nearest = distance;
    }
  }
  return best;
}

/** A widget, or a stack of them, on its way to the new area. */
interface Placed {
  readonly instances: WidgetInstance[];
  readonly from: Size;
  /** Its place in the area it was put on. */
  readonly origin: Rect;
  rect: Rect;
  /** Put on this very area: it does not move. */
  readonly here: boolean;
}

/** `first` ends before `second` starts, side by side or one above the other. */
interface Order { readonly first: number; readonly second: number; readonly axis: 'x' | 'y' }

const LENGTH = { x: 'width', y: 'height' } as const;

/** How two widgets were beside each other where they were put; nothing when one was over the other. */
function ordersOf(all: readonly Placed[], one: number, two: number, cell: number): Order[] {
  const a = all[one].origin;
  const from = all[one].from;
  const other = all[two];
  const b = other.from.width === from.width && other.from.height === from.height ? other.origin
    : equivalentRect(other.origin, other.from, from, other.instances[0].anchor ?? 'tl', cell);
  return (['x', 'y'] as const).flatMap((axis) =>
    a[axis] + a[LENGTH[axis]] <= b[axis] ? [{ first: one, second: two, axis }]
      : b[axis] + b[LENGTH[axis]] <= a[axis] ? [{ first: two, second: one, axis }] : []);
}

/** Where the widgets start along an axis: each where it wishes, or as near as the orders and the room allow. */
function lineUp(all: readonly Placed[], orders: readonly Order[], axis: 'x' | 'y', room: number, cell: number): number[] {
  const lengths = all.map(({ rect }) => rect[LENGTH[axis]]);
  const starts = all.map(({ rect }) => rect[axis]);
  // The furthest each one can be, so that those that come after it have their place.
  const most = all.map(({ here }, index) => {
    const free = room - lengths[index];
    return here || Math.min(starts[index], free - starts[index]) <= cell ? starts[index] : free;
  });
  const mine = orders.filter((order) => order.axis === axis);
  for (let changed = true, pass = 0; changed && pass < all.length; pass++) {
    changed = false;
    for (const { first, second } of mine) {
      const limit = most[second] - lengths[first];
      const start = starts[first] + lengths[first];
      if (most[first] <= limit && starts[second] >= start) continue;
      most[first] = Math.min(most[first], limit);
      starts[second] = Math.max(starts[second], start);
      changed = true;
    }
  }
  return starts.map((start, index) => all[index].here ? all[index].rect[axis] : Math.max(0, Math.min(start, most[index])));
}

/** Moves the widgets apart that went one over another, as little as it takes, in the order they were in. */
function moveApart(all: readonly Placed[], area: Size, cell: number): void {
  const wishes = all.map(({ rect }) => rect);
  const beside = new Map<string, Order[]>();
  const orders: Order[] = [];
  const conflicts = (): [number, number, Order[]][] => all.flatMap((one, a) => all.slice(a + 1).flatMap((two, index) => {
    const b = a + 1 + index;
    if (!overlap(one.rect, two.rect) || one.here && two.here) return [];
    const key = `${a} ${b}`;
    if (!beside.has(key)) beside.set(key, ordersOf(all, a, b, cell));
    const left = beside.get(key)!;
    return left.length > 0 ? [[a, b, left] as [number, number, Order[]]] : [];
  }));
  for (let pass = 0; pass <= all.length; pass++) {
    const added = conflicts().map(([, , left]) => left.filter((order) => !orders.includes(order))
      .sort((p, q) => tooClose(all, p) - tooClose(all, q))[0]).filter((order) => order !== undefined);
    if (added.length === 0) break;
    orders.push(...added);
    wishes.forEach((rect, index) => { all[index].rect = rect; });
    const xs = lineUp(all, orders, 'x', area.width, cell);
    const ys = lineUp(all, orders, 'y', area.height, cell);
    all.forEach((one, index) => { one.rect = { ...one.rect, x: xs[index], y: ys[index] }; });
  }
  // No room is left in that order: anywhere free, then.
  for (const [a, b] of conflicts()) {
    const [moved, at] = all[b].here ? [all[a], a] : [all[b], b];
    if (overlap(all[a].rect, all[b].rect)) moved.rect = nearestFree(moved.rect, all.filter((_one, index) => index !== at).map(({ rect }) => rect), area);
  }
}

/** By how much two widgets are out of their order. */
const tooClose = (all: readonly Placed[], { first, second, axis }: Order): number =>
  all[first].rect[axis] + all[first].rect[LENGTH[axis]] - all[second].rect[axis];

/**
 * The desktop widgets of one screen as they are on a work area of this size: each has the cell, the offset and the area
 * that say so. The widgets put on this very area stay in their place, as do those that do not say where they were put.
 * The others take their equivalent place. A smaller screen brings them closer to each other, but never puts one over
 * another, unless it already was or there is no room left.
 */
export function placedOn(instances: readonly WidgetInstance[], area: Size, grid: number): Map<string, WidgetInstance> {
  const cell = cellSize(grid);
  const placed = new Map<string, Placed>();
  for (const instance of instances) {
    const together = placed.get(instance.stack ?? instance.id);
    if (together) {
      together.instances.push(instance);
      continue;
    }
    const from = instance.areaWidth && instance.areaHeight ? { width: instance.areaWidth, height: instance.areaHeight } : area;
    const origin = widgetGridPlacement(instance, relativeTo(from), grid);
    placed.set(instance.stack ?? instance.id, { instances: [instance], from, origin, here: from.width === area.width && from.height === area.height,
      rect: equivalentRect(origin, from, area, instance.anchor ?? 'tl', cell) });
  }
  const all = [...placed.values()];
  if (all.some(({ here }) => !here)) moveApart(all, area, cell);
  return new Map(all.flatMap((one) => one.instances.map((instance) => [instance.id, one.here ? instance : {
    ...instance, ...storeAnchorPoint(anchorPoint(one.rect, instance.anchor ?? 'tl'), cell), areaWidth: area.width, areaHeight: area.height,
  }] as const)));
}
