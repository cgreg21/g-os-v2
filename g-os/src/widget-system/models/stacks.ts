import type { FreeCell } from './free-cell.ts';
import type { WidgetInstance } from './instances.ts';

/**
 * Stacks: desktop widgets that share one place, where one of them is shown at a time. Plain data, so it can be tested
 * with Node. The widgets of a stack have the same `stack`; the last one left is an ordinary widget.
 */

/** What the widgets of a stack have in common. */
const SHARED = ['monitor', 'column', 'row', 'anchor', 'offsetX', 'offsetY', 'areaWidth', 'areaHeight', 'columns', 'rows', 'locked', 'foreground'] as const;

const sharedFields = (from: Partial<WidgetInstance>): Partial<WidgetInstance> =>
  Object.fromEntries(SHARED.filter((key) => key in from).map((key) => [key, from[key]]));

/** The widgets of the stack of `id`, itself included, in the order they are shown. */
export function stackOf(instances: readonly WidgetInstance[], id: string): WidgetInstance[] {
  const one = instances.find((instance) => instance.id === id);
  if (!one) return [];
  return one.stack ? instances.filter(({ stack }) => stack === one.stack) : [one];
}

/** Changes a widget. The others of its stack follow it: same place, same size, same layer. */
export function updateInstance(instances: readonly WidgetInstance[], id: string, changes: Partial<WidgetInstance>): WidgetInstance[] {
  const together = new Set(stackOf(instances, id));
  const common = sharedFields(changes);
  return instances.map((one) => one.id === id ? { ...one, ...changes } : together.has(one) ? { ...one, ...common } : one);
}

/** Puts a widget, and those of its stack, at the end of the stack of another one, at its place. `fresh` names a new stack. */
export function stackOnto(instances: readonly WidgetInstance[], id: string, onto: string, fresh: string): WidgetInstance[] {
  const target = instances.find((instance) => instance.id === onto);
  const moved = stackOf(instances, id);
  if (!target || moved.some((one) => one.id === onto)) return [...instances];
  const stack = target.stack ?? fresh;
  const rest = instances.filter((one) => !moved.includes(one)).map((one) => one.id === onto ? { ...one, stack } : one);
  const end = rest.map((one) => one.stack).lastIndexOf(stack) + 1;
  return [...rest.slice(0, end), ...moved.map((one) => ({ ...one, ...sharedFields(target), stack })), ...rest.slice(end)];
}

/** Takes a widget out of its stack, to a free cell when the screen has one. */
export function unstack(instances: readonly WidgetInstance[], id: string, cell: FreeCell | null): WidgetInstance[] {
  return instances.map((one) => one.id === id
    ? { ...one, stack: undefined, ...(cell && { ...cell, anchor: 'tl' as const, offsetX: 0, offsetY: 0 }) }
    : one);
}

/** The widget shown among those of a stack that have something to show: the chosen one, or else the first. */
export const shownIn = (present: readonly string[], chosen: readonly string[]): string | undefined =>
  present.find((id) => chosen.includes(id)) ?? present[0];

/** The widget `step` places after another one, around the stack. */
export function turned(present: readonly string[], from: string | undefined, step: number): string | undefined {
  const { length } = present;
  return present[(((Math.max(0, present.indexOf(from ?? '')) + step) % length) + length) % length];
}

/**
 * The widgets that call for attention: music that starts, a timer that runs, a low battery. The latest one is shown,
 * until its call ends or the user chooses another widget.
 */
export class Calls {
  /** In the order of the calls; false once the user has turned them down. */
  private readonly calls = new Map<string, boolean>();

  update(id: string, calling: boolean): void {
    if (!calling) this.calls.delete(id);
    else if (!this.calls.has(id)) this.calls.set(id, true);
  }

  turnDown(ids: readonly string[]): void {
    for (const id of ids) if (this.calls.has(id)) this.calls.set(id, false);
  }

  latest(present: readonly string[]): string | undefined {
    return [...this.calls].filter(([id, heard]) => heard && present.includes(id)).at(-1)?.[0];
  }
}
