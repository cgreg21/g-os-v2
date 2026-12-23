/** Periods of the day, in minutes since midnight. Plain data, so it can be tested with Node. */

export const DAY = 24 * 60;

export const minutesOf = (date: Date): number => date.getHours() * 60 + date.getMinutes();

const two = (value: number): string => String(value).padStart(2, '0');

/** "07:30". */
export const timeText = (minutes: number): string => `${two(Math.floor(minutes / 60) % 24)}:${two(minutes % 60)}`;

/** The minutes of "7:30", "7h30", "7h" or "7"; null for another text. */
export function readTime(text: string): number | null {
  const [, hours, minutes = '0'] = /^\s*(\d{1,2})\s*(?:[:hH]\s*(\d{1,2})?)?\s*$/.exec(text) ?? [];
  if (hours === undefined || Number(hours) > 23 || Number(minutes) > 59) return null;
  return Number(hours) * 60 + Number(minutes);
}

/**
 * Whether a moment is in a period that may go past midnight. From Monday to Friday only, the night of Friday lasts
 * until Saturday morning.
 */
export function inPeriod(date: Date, from: number, to: number, weekdaysOnly = false): boolean {
  const now = minutesOf(date);
  const after = from > to && now < to;
  if (!(from < to ? now >= from && now < to : from > to && (now >= from || after))) return false;
  const day = (date.getDay() + (after ? 6 : 0)) % 7;
  return !weekdaysOnly || (day >= 1 && day <= 5);
}
