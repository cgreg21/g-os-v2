/** Formats of the world clock, kept apart from GJS so they can be tested with Node. */

import type { CompactFormat, CompactView } from '../../../g-os/types/compact-view.js';

export interface WorldClockFormats {
  readonly time: Intl.DateTimeFormat;
  readonly date: Intl.DateTimeFormat;
  /** The hour from 0 to 23, whatever is shown. */
  readonly hour: Intl.DateTimeFormat;
}

/** Shown instead of the time when the time zone is unknown. */
export const INVALID_TIMEZONE = 'Fuseau invalide';

/** The time and the date formats of a time zone, or null when the zone is unknown. */
export function worldClockFormats(timezone: string, twelveHour: boolean): WorldClockFormats | null {
  try {
    return {
      time: new Intl.DateTimeFormat(undefined, {timeZone: timezone, hour: '2-digit', minute: '2-digit', hour12: twelveHour}),
      date: new Intl.DateTimeFormat(undefined, {timeZone: timezone, weekday: 'short', day: 'numeric', month: 'short'}),
      hour: new Intl.DateTimeFormat('en-GB', {timeZone: timezone, hour: '2-digit', hour12: false}),
    };
  } catch {
    return null;
  }
}

/** The title of the card: the city, or a generic title without one. */
export function worldClockTitle(city: string): string {
  return city || 'Horloge mondiale';
}

/** The first and the last hour of the day, there. */
const MORNING = 7;
const EVENING = 20;

/** The sun or the moon: is it a good time to call? */
export function skyIcon(hour: number): string {
  return hour >= MORNING && hour < EVENING ? 'weather-clear-symbolic' : 'weather-clear-night-symbolic';
}

/** What g-os shows in the bar and in the Dock; `hour` is the one of the city, from 0 to 23. */
export function worldClockCompact(city: string, time: string, hour: number, format: CompactFormat): CompactView {
  const place = city || 'Monde';
  const icon = skyIcon(hour);
  if (format === 'square') return { pictures: [{ icon, text: time.replace(/\s.*$/, '') }], name: `${place} — ${time}` };
  return { pictures: [{ icon }], title: time, detail: place, name: `${place} — ${time}` };
}
