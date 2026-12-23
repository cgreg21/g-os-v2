/** Rates and scale of the network widget, kept apart from GJS so they can be tested with Node. */
import type { CompactFormat, CompactView } from '../../../g-os/types/compact-view.js';
import type { TrafficCounters } from './traffic-counters.ts';

/** Values of the `configuration` fields declared in widget.json. */
export interface NetworkConfig {
  readonly interval: number;
  readonly 'show-upload': boolean;
  readonly 'rate-size': number;
  readonly color: string;
  readonly [key: string]: string | number | boolean;
}

export interface Rates {
  readonly down: number;
  readonly up: number;
}

/**
 * Bytes per second between two samples taken `seconds` apart.
 * Returns null when there is no baseline yet, when the interfaces changed (the route moved, so the totals do not
 * compare) or when a counter went backwards (an interface was reset): the next sample becomes the new baseline.
 */
export function ratesBetween(previous: TrafficCounters | null, current: TrafficCounters, seconds: number): Rates | null {
  if (!previous || seconds <= 0) return null;
  if (previous.interfaces !== current.interfaces) return null;
  if (current.rx < previous.rx || current.tx < previous.tx) return null;
  return {
    down: (current.rx - previous.rx) / seconds,
    up: (current.tx - previous.tx) / seconds,
  };
}

/** Without a connection. */
export const OFFLINE = 'Hors ligne';

const UNITS = ['o/s', 'Kio/s', 'Mio/s', 'Gio/s'] as const;

/** Bytes per second as « 805 o/s », « 1,6 Kio/s » or « 12 Mio/s »: three digits at most, so that the width stays steady. */
export function formatRate(bytes: number): string {
  let value = Math.max(0, bytes);
  let unit = 0;
  while (Math.round(value) >= 1000 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const text = unit > 0 && value < 9.95 ? value.toFixed(1).replace('.', ',') : String(Math.round(value));
  return `${text} ${UNITS[unit]}`;
}

/** The rates the curves keep: g-os draws as many. */
const KEPT_RATES = 32;
/** The curves reach their top at this rate at least (bytes per second): an idle network stays a flat line. */
const LOWEST_TOP = 50 * 1024;

export const withRates = (history: readonly Rates[], rates: Rates): readonly Rates[] => [...history, rates].slice(-KEPT_RATES);

/** Both curves from 0 to 100 on the same scale, so that they compare. */
export function curves(history: readonly Rates[]): { readonly down: readonly number[]; readonly up: readonly number[] } {
  const top = Math.max(LOWEST_TOP, ...history.flatMap(({ down, up }) => [down, up]));
  return { down: history.map(({ down }) => down / top * 100), up: history.map(({ up }) => up / top * 100) };
}

/** Sizes in pixels. */
export interface NetworkSizes {
  readonly column: number;
  readonly text: number;
  readonly curve: number;
}

/** Margins of the card, space between its columns, and the name of a rate with the spaces around the curve. */
const MARGINS = 28;
const COLUMN_GAP = 16;
const NAME = 28;
const LOWEST_CURVE = 24;
const HIGHEST_CURVE = 140;
/** Width of the longest rate, « ↓ 999 Kio/s », and height of a line, for a text of one pixel. */
const RATE_WIDTH = 6.6;
const LINE = 1.4;

/** A column with its curve for each rate; null when the card only has room for the rates. */
export function networkSizes(width: number, height: number, columns: number, largestText: number): NetworkSizes | null {
  const column = Math.floor((width - MARGINS - COLUMN_GAP * (columns - 1)) / columns);
  const text = Math.min(largestText, Math.floor(column / RATE_WIDTH));
  const curve = Math.min(HIGHEST_CURVE, height - MARGINS - NAME - Math.ceil(text * LINE));
  return column < 90 || curve < LOWEST_CURVE ? null : { column, text, curve };
}

/** The size keeps its decimals: rounded to a pixel, a text fitted to the widget would not always fit. */
export function textStyle(size: number, color: string, bold: boolean): string {
  return `font-size: ${Math.max(1, Math.floor(size * 100) / 100)}px; color: ${color}; font-weight: ${bold ? 'bold' : 'normal'};`;
}

/** « 2,8M » for « 2,8 Mio/s », where there is no room. */
const shortRate = (bytes: number): string => formatRate(bytes).replace(/ (o)?(.)?.*$/, (_all, byte: string | undefined, unit: string) => byte ?? unit);

/** What g-os shows in the bar and in the Dock. Without rates, `status` tells why. */
export function networkCompact(rates: Rates | null, status: string, color: string, format: CompactFormat): CompactView {
  if (!rates) {
    const icon = status === OFFLINE ? 'network-offline-symbolic' : 'network-transmit-receive-symbolic';
    return format === 'square' ? { pictures: [{ icon }], name: status, color } : { pictures: [{ icon }], title: status, color };
  }
  const [title, detail] = [`↓ ${formatRate(rates.down)}`, `↑ ${formatRate(rates.up)}`];
  if (format === 'square') return { pictures: [{ text: `↓${shortRate(rates.down)}\n↑${shortRate(rates.up)}` }], name: `${title}  ${detail}`, color };
  return { pictures: format === 'large' ? [{ icon: 'network-transmit-receive-symbolic' }] : [], title, detail, name: `${title}  ${detail}`, color, textWidth: 78 };
}
