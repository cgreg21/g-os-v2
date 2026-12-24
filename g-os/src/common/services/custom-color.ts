import { clamp } from 'gnome-extension-framework/runtime';

export interface CustomColor {
  red: number;
  green: number;
  blue: number;
  /** 0 (transparent) to 255 (opaque). */
  alpha: number;
}

const HEX_COLOR = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})([\da-f]{2})?$/i;

/** Parses "#rrggbb" or "#rrggbbaa". Returns null for an empty or invalid value, which means "use the theme". */
export function parseCustomColor(value: unknown): CustomColor | null {
  const match = HEX_COLOR.exec(typeof value === 'string' ? value : '');
  if (!match) return null;
  return {
    red: Number.parseInt(match[1], 16),
    green: Number.parseInt(match[2], 16),
    blue: Number.parseInt(match[3], 16),
    alpha: match[4] ? Number.parseInt(match[4], 16) : 255,
  };
}

/** Formats a colour as "#rrggbbaa", the representation stored in GSettings. */
export function formatCustomColor(color: CustomColor): string {
  return `#${[color.red, color.green, color.blue, color.alpha]
    .map((channel) => Math.round(clamp(channel, 0, 255)).toString(16).padStart(2, '0'))
    .join('')}`;
}

export function customColorCss(color: CustomColor): string {
  return `rgba(${color.red}, ${color.green}, ${color.blue}, ${(color.alpha / 255).toFixed(3)})`;
}
