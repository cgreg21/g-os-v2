/** Sizes and levels of the bars, kept apart from GJS so they can be tested with Node. */
import type { BatteryDevice } from './batteries-format.ts';

export type MeterSurface = 'desktop' | 'dock' | 'topbar';

/** Sizes in pixels. */
export interface MeterSizes {
  readonly icon: number;
  readonly barWidth: number;
  readonly barHeight: number;
  /** Between an icon and its bar. */
  readonly gap: number;
  /** Between two devices. */
  readonly spacing: number;
}

/** The room of a Dock widget, without its padding, in the sizes below. */
const DOCK_ROOM = 64;
const DOCK_PADDING = 4;
/** The Dock itself scales down what is made for this height. */
const DOCK_MINIMUM = 40;

/** At scale 1. On the desktop they are the largest ones, scaled down to fit the widget. */
const SIZES: Readonly<Record<MeterSurface, MeterSizes>> = {
  desktop: { icon: 36, barWidth: 30, barHeight: 200, gap: 14, spacing: 28 },
  dock: { icon: 24, barWidth: 11, barHeight: DOCK_ROOM - 24 - 4, gap: 4, spacing: 8 },
  topbar: { icon: 14, barWidth: 5, barHeight: 16, gap: 4, spacing: 10 },
};

/** The scale that fills the height of a Dock of this icon size. */
export function dockScale(iconSize: number): number {
  return (Math.max(DOCK_MINIMUM, iconSize) - DOCK_PADDING * 2) / DOCK_ROOM;
}

export function meterSizes(surface: MeterSurface, scale: number): MeterSizes {
  const sizes = Object.entries(SIZES[surface]).map(([key, size]) => [key, Math.max(1, Math.floor(size * scale))]);
  return Object.fromEntries(sizes) as unknown as MeterSizes;
}

/**
 * A size given as a style. Clutter keeps an outdated measure of what holds an actor whose `width` changes twice before
 * it is laid out, which is what fitting a content to its room does.
 */
export function sizeStyle(width: number, height: number): string {
  return `width: ${width}px; height: ${height}px;`;
}

/** The height of the filled part of a bar, for a level from 0 to 100. */
export function levelHeight(percent: number, barHeight: number): number {
  return Math.round(Math.max(0, Math.min(100, percent)) / 100 * barHeight);
}

/** The devices there is room for: those that need charging first, in their usual order. */
export function lowestOf(devices: readonly BatteryDevice[], count: number): readonly BatteryDevice[] {
  if (devices.length <= count) return devices;
  const kept = new Set([...devices].sort((a, b) => a.percentage - b.percentage).slice(0, count));
  return devices.filter((device) => kept.has(device));
}
