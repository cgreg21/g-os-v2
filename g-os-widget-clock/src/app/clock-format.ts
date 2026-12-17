/** Formats used by the clock, kept apart from GJS so they can be tested with Node. */
export type ClockFormat = 'Systeme' | '24 h' | '12 h';

/** GLib.DateTime.format pattern of the time, or undefined to use the GNOME system clock text. */
export function timePattern(format: ClockFormat): string | undefined {
  if (format === '24 h') return '%H:%M';
  if (format === '12 h') return '%I:%M %p';
  return undefined;
}

export const DATE_PATTERN = '%A %d %B';
