import GLib from 'gi://GLib';
import type { DateTimeLike } from './reclock-texts.ts';

/**
 * Current time in an IANA zone, or null when no zone is configured. GLib falls back to UTC for a zone it does
 * not know, so an unknown name shows UTC time under its label.
 */
export function zonedNow(zoneName: string): DateTimeLike | null {
  const zone = zoneName.trim();
  if (!zone) return null;
  return GLib.DateTime.new_now(GLib.TimeZone.new(zone));
}
