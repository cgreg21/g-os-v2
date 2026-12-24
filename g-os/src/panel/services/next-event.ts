import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import type { ClockService } from '../../core/services/clock-service.ts';
import { EVENT_RANGE, nextEvent, type CalendarEvent, type NextEvent } from '../models/next-event.ts';

interface EventSource {
  _lastRequestEnd?: Date | null;
  requestRange(begin: Date, end: Date): void;
  getEvents(begin: Date, end: Date): CalendarEvent[];
  connect(signal: 'changed', callback: () => void): number;
  disconnect(id: number): void;
}

/** The days GNOME asks for: the weeks of a month. */
const REQUESTED = 42 * 86_400_000;

/**
 * Follows the next event of the calendars of GNOME, minute by minute. The source is the one of the clock of the Shell:
 * the calendar server gives a single range of days at a time, a second source would take its own away.
 */
export function watchNextEvent(clock: ClockService, callback: (event: NextEvent | null) => void, scope: { add(cleanup: () => void): void }): void {
  let source: EventSource | null = null;
  let changed = 0;
  const release = () => {
    if (source && changed) source.disconnect(changed);
    source = null;
    changed = 0;
  };
  const show = () => {
    const now = new Date();
    // The Shell makes another source when the session is unlocked.
    const current: EventSource | null = (Main.panel.statusArea as any).dateMenu?._eventSource ?? null;
    if (current !== source) {
      release();
      source = current;
      changed = source?.connect('changed', show) ?? 0;
    }
    if (!source) return callback(null);
    if (Number(source._lastRequestEnd ?? 0) < now.getTime() + EVENT_RANGE)
      source.requestRange(new Date(now.getFullYear(), now.getMonth(), now.getDate()), new Date(now.getTime() + REQUESTED));
    callback(nextEvent(source.getEvents(new Date(now.getTime() - EVENT_RANGE), new Date(now.getTime() + EVENT_RANGE)), now));
  };
  const minute = clock.time?.connect('notify::clock', show);
  scope.add(() => {
    if (minute) clock.time?.disconnect(minute);
    release();
  });
  show();
}
