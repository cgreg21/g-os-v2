/** The next event of the calendar, kept apart from the Shell so it can be tested with Node. */

export interface CalendarEvent {
  readonly date: Date;
  readonly end: Date;
  readonly summary: string;
}

export interface NextEvent {
  readonly title: string;
  readonly start: Date;
  readonly end: Date;
}

const DAY = 86_400_000;
/** An event that has just begun is still the one to go to. */
const LATE = 5 * 60_000;

/** How far the next event is looked for. */
export const EVENT_RANGE = DAY;

/** The first event to come within a day; one that lasts the whole day has no time to be at. */
export function nextEvent(events: readonly CalendarEvent[], now: Date): NextEvent | null {
  const [from, to] = [now.getTime() - LATE, now.getTime() + EVENT_RANGE];
  const [first] = events.filter(({ date, end }) => date.getTime() >= from && date.getTime() <= to && end.getTime() - date.getTime() < DAY)
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  return first ? { title: first.summary, start: first.date, end: first.end } : null;
}
