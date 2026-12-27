import { normalizePanelLayout } from './panel-layout.ts';

/** Layout id of the arrow. It folds everything that comes before it in its zone. */
export const ARROW = 'collapse';

const idOf = (entry: string): string => entry.slice(entry.indexOf(':') + 1);
const zoneOf = (entry: string): string => entry.slice(0, entry.indexOf(':'));

/** The items before the arrow, in the order of the bar. */
export function foldableIds(layout: readonly string[]): string[] {
  const arrow = layout.findIndex((entry) => idOf(entry) === ARROW);
  if (arrow < 0) return [];
  const zone = zoneOf(layout[arrow]!);
  return layout.slice(0, arrow).filter((entry) => zoneOf(entry) === zone).map(idOf);
}

/** The layout as saved, with its missing items, and the widgets and application icons it names. */
export const wholeLayout = (saved: readonly string[], others: readonly string[] = []): string[] =>
  normalizePanelLayout(saved, [...saved.map(idOf), ...others].filter((id) => /^(?:tray|background|widget)-/.test(id)));

/** Puts items just before the arrow, where it folds them, or just after it, where they stay. */
export function placeByArrow(layout: readonly string[], ids: readonly string[], folded: boolean): string[] {
  const moved = new Set(ids.filter((id) => id !== ARROW));
  const known = new Set(layout.map(idOf));
  const order = [...layout.map(idOf).filter((id) => moved.has(id)), ...[...moved].filter((id) => !known.has(id))];
  const entries = layout.filter((entry) => !moved.has(idOf(entry)));
  const arrow = entries.findIndex((entry) => idOf(entry) === ARROW);
  if (arrow < 0) return [...layout];
  const zone = zoneOf(entries[arrow]!);
  entries.splice(folded ? arrow : arrow + 1, 0, ...order.map((id) => `${zone}:${id}`));
  return entries;
}

/**
 * The layout of a bar whose folded items were ticked in a list: they go before the arrow, and the arrow before the
 * other items of its zone, so that the same items are folded.
 */
export function foldByPlace(layout: readonly string[], ticked: readonly string[]): string[] {
  const entry = layout.find((value) => idOf(value) === ARROW);
  if (!entry) return [...layout];
  const entries = layout.filter((value) => value !== entry);
  const first = entries.findIndex((value) => zoneOf(value) === zoneOf(entry));
  entries.splice(first < 0 ? entries.length : first, 0, entry);
  return placeByArrow(entries, ticked, true);
}
