/** Texts, colours and scale of the battery widget, kept apart from GJS so they can be tested with Node. */
import type { CompactView } from '../../../g-os/types/compact-view.js';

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

export const isLow = (percentage: number | null, state: BatteryState): boolean => percentage !== null && percentage <= LOW_LEVEL && state === 'discharging';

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

/** The icon of the level, in steps of ten. */
export function batteryIcon(percentage: number, charging: boolean): string {
  const step = Math.max(0, Math.min(100, Math.round(percentage / 10) * 10));
  return `battery-level-${step}${charging ? step === 100 ? '-charged' : '-charging' : ''}-symbolic`;
}

/** What g-os shows in the bar; `percentage` is null without a battery. */
export function batteryCompact(level: string, percentage: number | null, state: BatteryState, remaining: string, color: string): CompactView {
  const plugged = state === 'charging' || state === 'fully-charged' || state === 'pending-charge';
  const icon = percentage === null ? 'battery-missing-symbolic' : batteryIcon(percentage, plugged);
  return { pictures: [{ icon }], title: level, detail: remaining.replace(/^\D+/, ''), color };
}
