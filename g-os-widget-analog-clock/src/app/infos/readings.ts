/** What a small dial of the clock tells: texts and levels, kept apart from GJS so they can be tested with Node. */

export const INFO_KINDS = ['date', 'battery', 'cpu', 'memory', 'weather', 'event'] as const;
export type InfoKind = typeof INFO_KINDS[number];

export type GlyphName = 'calendar' | 'battery' | 'cpu' | 'memory' | 'sun' | 'moon' | 'fair' | 'cloud' | 'rain' | 'snow' | 'storm' | 'fog';

export interface Reading {
  readonly glyph: GlyphName;
  /** In the dial, under or over its glyph. */
  readonly text: string;
  /** Beside the clock, in the Dock. */
  readonly line: string;
  /** From 0 to 1, for a gauge around the text. */
  readonly level?: number;
  /** To be noticed: a low battery, a memory that is full. */
  readonly alert?: boolean;
}

/** While there is nothing to tell: no battery, no city, no event. */
const NOTHING: Readonly<Record<InfoKind, Reading>> = {
  date: { glyph: 'calendar', text: '–', line: '' },
  battery: { glyph: 'battery', text: '–', line: 'Pas de batterie' },
  cpu: { glyph: 'cpu', text: '–', line: '' },
  memory: { glyph: 'memory', text: '–', line: '' },
  weather: { glyph: 'cloud', text: '–', line: 'Pas de météo' },
  event: { glyph: 'calendar', text: '–', line: 'Aucun rendez-vous' },
};
export const emptyReading = (kind: InfoKind): Reading => NOTHING[kind];

const LOW_BATTERY = 20;
const HIGH_USE = 0.9;
const HOUR = 60;

const inFrench = (date: Date, options: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat('fr-FR', options).format(date);

export function dateReading(now: Date): Reading {
  return { glyph: 'calendar', text: String(now.getDate()), line: inFrench(now, { weekday: 'short', day: 'numeric', month: 'short' }) };
}

export function batteryReading(percentage: number | null, charging: boolean): Reading {
  if (percentage === null) return emptyReading('battery');
  const value = Math.round(percentage);
  return { glyph: 'battery', text: String(value), line: `Batterie ${value} %`, level: percentage / 100, alert: !charging && percentage <= LOW_BATTERY };
}

/** The use of the processor or of the memory, from 0 to 1. */
export function useReading(kind: 'cpu' | 'memory', use: number | null): Reading {
  if (use === null) return emptyReading(kind);
  const value = Math.round(use * 100);
  return { glyph: kind, text: String(value), line: `${kind === 'cpu' ? 'Processeur' : 'Mémoire'} ${value} %`, level: use, alert: use >= HIGH_USE };
}

/** The names of the weather icons, by the start of what follows « weather- ». */
const SKIES: readonly (readonly [string, GlyphName])[] = [
  ['clear-night', 'moon'], ['clear', 'sun'], ['few-clouds', 'fair'], ['showers', 'rain'], ['freezing-rain', 'rain'], ['snow', 'snow'], ['storm', 'storm'], ['fog', 'fog'],
];

export function weatherReading(weather: { readonly icon?: string; readonly temperature: number; readonly condition: string } | null | undefined): Reading {
  if (!weather) return emptyReading('weather');
  const sky = (weather.icon ?? '').replace(/^weather-/, '');
  const degrees = `${Math.round(weather.temperature)}°`.replace(/^-0/, '0');
  return { glyph: SKIES.find(([name]) => sky.startsWith(name))?.[1] ?? 'cloud', text: degrees, line: `${degrees} ${weather.condition}` };
}

/** The time of the next event; in its last hour, the minutes left, that a gauge counts down. */
export function eventReading(event: { readonly title: string; readonly start: Date } | null, now: Date): Reading {
  if (!event) return emptyReading('event');
  const time = inFrench(event.start, { hour: '2-digit', minute: '2-digit' });
  const minutes = Math.ceil((event.start.getTime() - now.getTime()) / 60_000);
  const line = `${time} ${event.title}`;
  return minutes > HOUR ? { glyph: 'calendar', text: time, line }
    : { glyph: 'calendar', text: minutes > 0 ? `${minutes}′` : time, line, level: Math.max(0, minutes / HOUR), alert: minutes <= 5 };
}
