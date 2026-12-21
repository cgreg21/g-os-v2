/** The texts of the reClock widget, kept apart from GJS so they can be tested with Node. */
import { flag, text, type Config, type ElementId } from './reclock-config.ts';

/** The subset of GLib.DateTime used here. */
export interface DateTimeLike {
  format(pattern: string): string | null;
}

export const DATE_PATTERNS: Readonly<Record<string, string>> = {
  Court: '%d %b %Y',
  Long: '%d %B %Y',
  Numerique: '%d/%m/%Y',
  ISO: '%Y-%m-%d',
};

/**
 * GLib.DateTime.format pattern of the time for an explicit hour format, or undefined for the system format
 * (which uses the GNOME clock text).
 */
export function timePattern(format: string, seconds: boolean): string | undefined {
  if (format === '24 h') return seconds ? '%H:%M:%S' : '%H:%M';
  if (format === '12 h') return seconds ? '%I:%M:%S %p' : '%I:%M %p';
  return undefined;
}

/** The casing of the day and the date. "Capitale" upper-cases the first letter of each word. */
export function applyCase(value: string, textCase: string): string {
  switch (textCase) {
    case 'Majuscules': return value.toLocaleUpperCase();
    case 'Minuscules': return value.toLocaleLowerCase();
    case 'Capitale': return value.toLocaleLowerCase().replace(/(^|[\s-])(\S)/gu, (_match, before: string, letter: string) => before + letter.toLocaleUpperCase());
    default: return value;
  }
}

/** Replaces the colons of a time with the chosen separator. */
export function separated(time: string, separator: string): string {
  return time.replace(/:/g, separator);
}

export type ReclockTexts = Readonly<Record<ElementId, string>>;

/**
 * The texts of every element.
 * `systemTime` is the GNOME clock text, used for the main time in the system format without seconds.
 * `zoned` is the current time in the secondary timezone, or null when that line is hidden.
 */
export function reclockTexts(now: DateTimeLike, config: Config, systemTime: string, zoned: DateTimeLike | null): ReclockTexts {
  const seconds = flag(config, 'show-seconds');
  const hourFormat = text(config, 'hour-format');
  const separator = text(config, 'time-separator');
  const textCase = text(config, 'text-case');

  const day = applyCase(now.format('%A') ?? '', textCase);
  const date = applyCase(now.format(DATE_PATTERNS[text(config, 'date-style')] ?? DATE_PATTERNS.Court) ?? '', textCase);

  const pattern = timePattern(hourFormat, seconds);
  const time = pattern
    ? separated(now.format(pattern) ?? '', separator)
    : separated(seconds ? (now.format('%X') ?? '') : systemTime, separator);

  // The secondary line always has an explicit pattern: the system format becomes locale time.
  const zonedPattern = pattern ?? (seconds ? '%X' : '%R');
  const label = text(config, 'timezone-label') || text(config, 'timezone');
  const secondary = zoned ? `${label}  ${separated(zoned.format(zonedPattern) ?? '', separator)}` : '';

  return { day, date, time, secondary };
}
