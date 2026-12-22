/** Sizes and levels of the monitor, kept apart from GJS so they can be tested with Node. */

/** `tile` is the 1x1 Dock format. */
export type MonitorSurface = 'desktop' | 'dock' | 'tile' | 'topbar';

/** Sizes in pixels. */
export interface MonitorSizes {
  readonly icon: number;
  readonly barWidth: number;
  readonly barHeight: number;
  /** Between an icon and its bar. */
  readonly gap: number;
  /** Between the processor and the memory. */
  readonly spacing: number;
}

/** The room of a Dock widget, without its padding, in the sizes below. */
const DOCK_ROOM = 64;
const DOCK_PADDING = 4;
/** The Dock itself scales down what is made for this height. */
const DOCK_MINIMUM = 40;

/** At scale 1. On the desktop they are the largest ones, scaled down to fit the widget. */
const SIZES: Readonly<Record<MonitorSurface, MonitorSizes>> = {
  desktop: { icon: 36, barWidth: 30, barHeight: 200, gap: 14, spacing: 56 },
  dock: { icon: 34, barWidth: 14, barHeight: DOCK_ROOM, gap: 8, spacing: 22 },
  tile: { icon: 24, barWidth: 11, barHeight: DOCK_ROOM - 24 - 4, gap: 4, spacing: 10 },
  topbar: { icon: 14, barWidth: 5, barHeight: 16, gap: 4, spacing: 10 },
};

/** The scale that fills the height of a Dock of this icon size. */
export function dockScale(iconSize: number): number {
  return (Math.max(DOCK_MINIMUM, iconSize) - DOCK_PADDING * 2) / DOCK_ROOM;
}

export function monitorSizes(surface: MonitorSurface, scale: number): MonitorSizes {
  const sizes = Object.entries(SIZES[surface]).map(([key, size]) => [key, Math.max(1, Math.floor(size * scale))]);
  return Object.fromEntries(sizes) as unknown as MonitorSizes;
}

/** The memory in use, from 0 to 100. */
export function memoryUsage(used: number, total: number): number {
  return total > 0 ? Math.max(0, Math.min(100, used / total * 100)) : 0;
}

/** The height of the filled part of a bar, for a level from 0 to 100. */
export function levelHeight(percent: number, barHeight: number): number {
  return Math.round(Math.max(0, Math.min(100, percent)) / 100 * barHeight);
}
