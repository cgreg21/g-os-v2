/** Geometry and colours of the analog clock, kept apart from Cairo so they can be tested with Node. */

export interface AnalogConfig {
  readonly 'show-face': boolean;
  readonly 'show-seconds': boolean;
  readonly color: string;
  readonly 'accent-color': string;
  readonly [key: string]: string | number | boolean;
}

export interface Rgba {
  readonly red: number;
  readonly green: number;
  readonly blue: number;
  readonly alpha: number;
}

/** Hands as angles in radians, measured clockwise from 12 o'clock. */
export interface HandAngles {
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
}

/** Hand angles for a time. The hour hand moves with the minutes, the minute hand with the seconds. */
export function handAngles(date: { hours: number; minutes: number; seconds: number }): HandAngles {
  const second = (date.seconds / 60) * 2 * Math.PI;
  const minute = ((date.minutes + date.seconds / 60) / 60) * 2 * Math.PI;
  const hour = (((date.hours % 12) + date.minutes / 60) / 12) * 2 * Math.PI;
  return { hour, minute, second };
}

/** Converts an angle measured clockwise from 12 o'clock into a canvas angle (0 at 3 o'clock, y down). */
export function canvasAngle(clockwise: number): number {
  return clockwise - Math.PI / 2;
}

/** Parses `#rgb`, `#rrggbb` or `#rrggbbaa`; falls back to opaque white. */
export function parseColor(value: string): Rgba {
  const fallback = { red: 1, green: 1, blue: 1, alpha: 1 };
  const hex = value.trim().replace(/^#/, '');
  if (!/^([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(hex)) return fallback;
  const full = hex.length === 3 ? hex.split('').map((digit) => digit + digit).join('') : hex;
  const channel = (index: number): number => parseInt(full.slice(index, index + 2), 16) / 255;
  return {
    red: channel(0),
    green: channel(2),
    blue: channel(4),
    alpha: full.length === 8 ? channel(6) : 1,
  };
}

/** A colour of the configuration, as the style of what is drawn with it. */
export function inkStyle(value: string): string {
  const { red, green, blue, alpha } = parseColor(value);
  return `color: rgba(${[red, green, blue].map((channel) => Math.round(channel * 255)).join(', ')}, ${alpha});`;
}

/** Radius of the face from the drawing size: fills the smaller side, minus a margin for the stroke. */
export function faceRadius(width: number, height: number): number {
  return Math.max(1, Math.min(width, height) / 2 - 2);
}
