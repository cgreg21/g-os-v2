/** Colour parsing for the rings, kept apart from GJS so it can be tested with Node. */

export interface Rgba {
  readonly red: number;
  readonly green: number;
  readonly blue: number;
  readonly alpha: number;
}

/** Parses `#rgb`, `#rrggbb` or `#rrggbbaa`; falls back to opaque white. */
export function parseColor(value: string): Rgba {
  const fallback = { red: 1, green: 1, blue: 1, alpha: 1 };
  const hex = value.trim().replace(/^#/, '');
  if (!/^([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(hex)) return fallback;
  const full = hex.length === 3 ? hex.split('').map((digit) => digit + digit).join('') : hex;
  const channel = (index: number): number => parseInt(full.slice(index, index + 2), 16) / 255;
  return { red: channel(0), green: channel(2), blue: channel(4), alpha: full.length === 8 ? channel(6) : 1 };
}

/** A colour of the configuration, as the style of what is drawn with it. */
export function colorStyle(value: string): string {
  const { red, green, blue, alpha } = parseColor(value);
  return `color: rgba(${[red, green, blue].map((channel) => Math.round(channel * 255)).join(', ')}, ${alpha});`;
}
