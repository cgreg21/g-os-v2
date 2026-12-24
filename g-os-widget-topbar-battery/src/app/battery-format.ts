/** Formats of the battery in the bar, kept apart from GJS so they can be tested with Node. */
import { batteryIcon } from 'gnome-extension-framework/runtime';
import type { CompactView } from '../../../g-os/types/compact-view.js';

/** The battery as UPower tells it; null while it is awaited, or without one. */
export interface BatteryReading {
  readonly percentage: number;
  readonly state: string;
}

/** What still counts as being on the mains. */
const PLUGGED = ['charging', 'fully-charged', 'pending-charge'];

export function batteryCompact(reading: BatteryReading | null, color: string): CompactView {
  return reading ? { pictures: [{ icon: batteryIcon(reading.percentage, PLUGGED.includes(reading.state)) }], title: `${Math.round(reading.percentage)} %`, color }
    : { pictures: [{ icon: 'battery-missing-symbolic' }], color };
}
