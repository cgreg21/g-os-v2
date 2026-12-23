/** Formats of the battery in the bar, kept apart from GJS so they can be tested with Node. */
import type { CompactView } from '../../../g-os/types/compact-view.js';

/** The battery as UPower tells it; null while it is awaited, or without one. */
export interface BatteryReading {
  readonly percentage: number;
  readonly state: string;
}

/** The icon of the level, in steps of ten. */
export function batteryIcon({ percentage, state }: BatteryReading): string {
  const step = Math.max(0, Math.min(100, Math.round(percentage / 10) * 10));
  const plugged = state === 'charging' || state === 'fully-charged' || state === 'pending-charge';
  return `battery-level-${step}${plugged ? step === 100 ? '-charged' : '-charging' : ''}-symbolic`;
}

export function batteryCompact(reading: BatteryReading | null, color: string): CompactView {
  return reading ? { pictures: [{ icon: batteryIcon(reading) }], title: `${Math.round(reading.percentage)} %`, color }
    : { pictures: [{ icon: 'battery-missing-symbolic' }], color };
}
