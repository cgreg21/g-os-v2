/** Formats used by the clock, kept apart from GJS so they can be tested with Node. */
import type { CompactFormat, CompactView } from '../../../g-os/types/compact-view.js';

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

/** What g-os shows in the bar and in the Dock. The square format has the hours above the minutes. */
export function clockCompact(time: string, date: string, showDate: boolean, format: CompactFormat): CompactView {
  if (format === 'square') return { pictures: [{ text: (time.match(/\d+/g) ?? [time]).slice(0, 2).join('\n') }], name: `${time} — ${date}` };
  return { title: time, detail: showDate && format === 'large' ? date : '', name: `${time} — ${date}` };
}
