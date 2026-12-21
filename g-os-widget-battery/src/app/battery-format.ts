/** Texts, colours and scale of the battery widget, kept apart from GJS so they can be tested with Node. */

/** The UPower battery states, in the order of the `State` property. */
export type BatteryState = 'unknown' | 'charging' | 'discharging' | 'empty' | 'fully-charged' | 'pending-charge' | 'pending-discharge';

/** Values of the `configuration` fields declared in widget.json. */
export interface BatteryConfig {
  readonly 'show-state': boolean;
  readonly 'show-time': boolean;
  readonly 'level-size': number;
  readonly 'text-size': number;
  readonly color: string;
  readonly [key: string]: string | number | boolean;
}

export const LOW_LEVEL = 20;
export const CRITICAL_LEVEL = 10;
export const WARNING_COLOR = '#ff9f0a';
export const CRITICAL_COLOR = '#ff453a';

export function stateLabel(state: BatteryState): string {
  switch (state) {
    case 'charging': return 'En charge';
    case 'discharging': return 'Sur batterie';
    case 'fully-charged': return 'Charge complète';
    case 'pending-charge': return 'En attente de charge';
    case 'pending-discharge': return 'En attente sur batterie';
    case 'empty': return 'Batterie vide';
    default: return '';
  }
}

/** A duration as "2 h 05 min", or "35 min" under an hour. */
export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours > 0 ? `${hours} h ${String(rest).padStart(2, '0')} min` : `${rest} min`;
}

/** Time to full while charging, time to empty while discharging; empty when UPower has no estimate. */
export function remainingText(state: BatteryState, timeToEmpty: number | null, timeToFull: number | null): string {
  if (state === 'charging' && timeToFull !== null) return `Complète dans ${formatDuration(timeToFull)}`;
  if (state === 'discharging' && timeToEmpty !== null) return `Restant ${formatDuration(timeToEmpty)}`;
  return '';
}

/** The colour of the level: warning and critical colours only while discharging, the base colour otherwise. */
export function levelColor(percentage: number, state: BatteryState, base: string): string {
  if (state !== 'discharging') return base;
  if (percentage <= CRITICAL_LEVEL) return CRITICAL_COLOR;
  if (percentage <= LOW_LEVEL) return WARNING_COLOR;
  return base;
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
