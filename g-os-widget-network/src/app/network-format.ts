/** Rates and scale of the network widget, kept apart from GJS so they can be tested with Node. */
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

/** A rate for the display, as `512 B/s`, `12.3 KB/s` or `4.5 MB/s`. */
export function formatRate(bytes: number): string {
  if (bytes < 1024) return `${Math.round(bytes)} B/s`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB/s`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB/s`;
}

export function textStyle(size: number, color: string, bold: boolean): string {
  return `font-size: ${Math.max(1, Math.round(size))}px; color: ${color}; font-weight: ${bold ? 'bold' : 'normal'};`;
}

export const SCALE_MIN = 0.3;
export const SCALE_MAX = 4;
/** Padding of the root element, from widget.css (8px on each side). */
export const ROOT_PADDING = 16;

/**
 * Scale that fits the content in the allocated size.
 * `naturalSize` is the content's preferred size at `currentScale` (padding included), `allocated` the actor's size.
 * The text is linear in its font size, so the content size at scale 1 is the measure divided by `currentScale`.
 */
export function fitScale(naturalSize: {width: number; height: number}, allocated: {width: number; height: number}, currentScale: number): number | null {
  const contentW = (naturalSize.width - ROOT_PADDING) / currentScale;
  const contentH = (naturalSize.height - ROOT_PADDING) / currentScale;
  const availW = allocated.width - ROOT_PADDING;
  const availH = allocated.height - ROOT_PADDING;
  if (contentW <= 0 || contentH <= 0 || availW <= 0 || availH <= 0) return null;
  const fitted = Math.min(availW / contentW, availH / contentH);
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, fitted));
}
