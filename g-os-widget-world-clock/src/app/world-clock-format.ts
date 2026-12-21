/** Formats of the world clock, kept apart from GJS so they can be tested with Node. */

export interface WorldClockFormats {
  readonly time: Intl.DateTimeFormat;
  readonly date: Intl.DateTimeFormat;
}

/** Shown instead of the time when the time zone is unknown. */
export const INVALID_TIMEZONE = 'Fuseau invalide';

/** The time and the date formats of a time zone, or null when the zone is unknown. */
export function worldClockFormats(timezone: string, twelveHour: boolean): WorldClockFormats | null {
  try {
    return {
      time: new Intl.DateTimeFormat(undefined, {timeZone: timezone, hour: '2-digit', minute: '2-digit', hour12: twelveHour}),
      date: new Intl.DateTimeFormat(undefined, {timeZone: timezone, weekday: 'short', day: 'numeric', month: 'short'}),
    };
  } catch {
    return null;
  }
}

/** The title of the card: the city, or a generic title without one. */
export function worldClockTitle(city: string): string {
  return city || 'Horloge mondiale';
}

/** The top bar: the city, or a generic name, and the time. */
export function worldClockTopText(city: string, time: string): string {
  return `${city || 'Monde'} ${time}`;
}
