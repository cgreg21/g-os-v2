/** Where something dropped on the Dock goes among its items. Plain data, so it can be tested with Node. */

/** An item along the Dock: where it starts, and its length. */
export interface Slot {
  readonly start: number;
  readonly size: number;
}

/** The addresses of a `text/uri-list`: one a line, without the comments. */
export function readUriList(text: string): string[] {
  return text.split(/\r?\n/).map((line) => line.trim()).filter((line) => line !== '' && !line.startsWith('#'));
}

/** The place between the items that is the closest to a point: its index, and where to mark it. */
export function insertionAt(slots: readonly Slot[], point: number): { index: number; at: number } {
  const next = slots.findIndex(({ start, size }) => point < start + size / 2);
  const index = next < 0 ? slots.length : next;
  const [before, after] = [slots[index - 1], slots[index]];
  const end = before && before.start + before.size;
  if (end === undefined) return { index, at: after?.start ?? point };
  return { index, at: after ? (end + after.start) / 2 : end };
}

/** The saved order of the Dock once `added` is put before the item shown at `index` (or after the last one). */
export function orderWith(saved: readonly string[], shown: readonly string[], added: readonly string[], index: number): string[] {
  const order = [...new Set([...saved, ...shown])].filter((key) => !added.includes(key));
  const next = shown[index];
  order.splice(next === undefined ? order.length : order.indexOf(next), 0, ...added);
  return order;
}
