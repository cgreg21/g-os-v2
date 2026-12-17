/** Formats used by the clock, kept apart from GJS so they can be tested with Node. */
export type ClockFormat = 'Systeme' | '24 h' | '12 h';

/** GLib.DateTime.format pattern of the time, or undefined to use the GNOME system clock text. */
export function timePattern(format: ClockFormat): string | undefined {
  if (format === '24 h') return '%H:%M';
  if (format === '12 h') return '%I:%M %p';
  return undefined;
}

export const DATE_PATTERN = '%A %d %B';

/** The time and the date shown: the pattern of the chosen format, or the system clock text when it has none. */
export function clockTexts(now: {format(pattern: string): string | null}, format: ClockFormat, systemTimeText: string): {time: string; date: string} {
  const pattern = timePattern(format);
  return {time: pattern ? now.format(pattern) ?? '' : systemTimeText, date: now.format(DATE_PATTERN) ?? ''};
}

/** The date is shown on the desktop and in the Dock detail panel, not in the compact Dock formats. */
export function clockShowsDate(showDate: boolean, target: string): boolean {
  return showDate && target === 'desktop';
}
