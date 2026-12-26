/** Geometry and colours of the analog clock, kept apart from Cairo so they can be tested with Node. */

export interface AnalogConfig {
  /** A folder of `assets/faces/`, or a face the user added. */
  readonly face: string;
  readonly shape: 'round' | 'square';
  readonly 'show-face': boolean;
  readonly 'show-seconds': boolean;
  readonly color: string;
  readonly 'accent-color': string;
  readonly [key: string]: string | number | boolean;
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

/** Radius of the face from the drawing size: fills the smaller side, minus a margin for the stroke. */
export function faceRadius(width: number, height: number): number {
  return Math.max(1, Math.min(width, height) / 2 - 2);
}
