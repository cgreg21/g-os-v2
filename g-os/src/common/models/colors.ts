/** The colours taken from the screen. Plain data, so it can be tested with Node. */

/** The setting that holds them, the latest first. */
export const PICKED_COLORS = 'picked-colors';
/** How many colours are kept. */
const KEPT = 24;

export const hexColor = (red: number, green: number, blue: number): string =>
  `#${[red, green, blue].map((value) => value.toString(16).padStart(2, '0')).join('')}`.toUpperCase();

/** The colour a text stands for ("#1e90ff", "#fff"), or null. */
export function colorOf(text: string): string | null {
  const color = text.trim();
  return /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(color) ? color : null;
}

/** The latest colours, this one first. */
export const withColor = (colors: readonly string[], color: string): string[] =>
  [color, ...colors.filter((other) => other !== color)].slice(0, KEPT);
