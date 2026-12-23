/** Sizes of the three displays, kept apart from GJS so they can be tested with Node. */
import type { BatteryDevice } from './batteries-format.ts';

/** `tile` is the 1x1 Dock format. */
export type MeterSurface = 'desktop' | 'dock' | 'tile' | 'topbar';

/** What is left inside the margins of the widget, in pixels. */
export interface Room {
  readonly width: number;
  readonly height: number;
}

/** Sizes in pixels, as the ones below. */
export interface MeterSizes {
  readonly icon: number;
  readonly barWidth: number;
  readonly barHeight: number;
  /** Between an icon and its bar. */
  readonly gap: number;
  /** The width of a device. */
  readonly item: number;
  /** Between two devices. */
  readonly spacing: number;
  readonly text: number;
}

export interface RingSizes {
  readonly ring: number;
  readonly item: number;
  readonly spacing: number;
  readonly text: number;
}

export interface RowSizes {
  readonly width: number;
  readonly height: number;
  readonly icon: number;
  readonly text: number;
}

/** A cell of the desktop grid, and the size of the widget in cells: the one of widget.json, unless it was changed. */
const CELL = 32;
const COLUMNS = 7;
const ROWS = 4;
/** The padding and the border of a desktop card. */
const CARD_MARGIN = 15;
/** The length of the large Dock format, in icons: `dockLength` in widget.json. */
export const DOCK_LENGTH = 3.25;
/** The Dock itself scales down what is made for this height. */
const DOCK_MINIMUM = 40;
/** The bars at their largest, above their icon: they keep these proportions in a smaller room. A tile has larger icons, to be readable. */
const STACKED = {
  desktop: { icon: 36, barWidth: 30, barHeight: 170, gap: 14 },
  tile: { icon: 95, barWidth: 38, barHeight: 130, gap: 15 },
} as const;
const TOPBAR = { icon: 14, barWidth: 5, barHeight: 16, gap: 4, spacing: 10, text: 13 };
/** The height of a line, and the width of « 100 % », for a text of one pixel. */
const LINE = 1.3;
const PERCENT = 2.9;
const SMALLEST_TEXT = 10;
/** Between two devices, at least. */
const CLOSEST = 6;

export function desktopRoom(columns: unknown, rows: unknown): Room {
  return {
    width: (Number(columns) || COLUMNS) * CELL - CARD_MARGIN * 2,
    height: (Number(rows) || ROWS) * CELL - CARD_MARGIN * 2,
  };
}

/** The margins of the Dock are shares of its height, so that the content fills it at every size. */
export function dockRoom(iconSize: number, square: boolean): Room {
  const size = Math.max(DOCK_MINIMUM, iconSize);
  const margin = Math.round(size / 8);
  return { width: Math.round(size * (square ? 1 : DOCK_LENGTH)) - margin * (square ? 2 : 3), height: size - margin * 2 };
}

/** The space between items that go from one edge of the room to the other. */
export function spaceBetween(room: number, item: number, count: number): number {
  return count > 1 ? Math.max(0, Math.floor((room - item * count) / (count - 1))) : 0;
}

/** The widest item for which this many of them fit in the room. */
const share = (room: number, count: number): number => Math.floor((room - CLOSEST * (count - 1)) / Math.max(1, count));

/** The bars, `text` being the size of the levels in words, or 0 without them. Only the bar at the top has no room to fill. */
export function meterSizes(surface: MeterSurface, room: Room, count: number, text = 0): MeterSizes {
  if (surface === 'topbar') return { ...TOPBAR, item: TOPBAR.icon + TOPBAR.gap + TOPBAR.barWidth };
  if (surface === 'dock') {
    const { height } = room;
    const [icon, barWidth, gap] = [Math.round(height * 0.44), Math.round(height * 0.15), Math.max(2, Math.round(height * 0.07))];
    const item = icon + gap + barWidth;
    return { icon, barWidth, barHeight: height, gap, item, spacing: spaceBetween(room.width, item, count), text: 0 };
  }
  const size = text > 0 ? Math.min(text, Math.max(SMALLEST_TEXT, Math.round(room.height * 0.11)), Math.floor(share(room.width, count) / PERCENT)) : 0;
  const line = Math.ceil(size * LINE);
  const { icon, barWidth, barHeight, gap } = STACKED[surface];
  const scale = Math.min(1, (room.height - line) / (icon + gap + barHeight), share(room.width, count) / icon);
  const scaled = (value: number): number => Math.max(1, Math.floor(value * scale));
  const sizes = { icon: scaled(icon), barWidth: scaled(barWidth), gap: scaled(gap), text: size };
  const item = Math.max(sizes.icon, Math.ceil(size * PERCENT));
  const spaces = sizes.gap * (size > 0 ? 2 : 1);
  return { ...sizes, barHeight: Math.min(barHeight, room.height - sizes.icon - spaces - line), item, spacing: spaceBetween(room.width, item, count) };
}

/** The rings, above the level and the name of each device: `largest` and `text` are the chosen sizes. */
export function ringSizes(room: Room, count: number, largest: number, text: number): RingSizes {
  const widest = share(room.width, count);
  // A name of seven letters fits under its ring.
  const size = Math.max(8, Math.min(text, Math.floor(widest / 4), Math.round(room.height * 0.12)));
  const ring = Math.max(16, Math.min(largest, widest, Math.floor(room.height - size * LINE * 2 - 8)));
  const item = Math.max(ring, Math.min(widest, size * 6));
  return { ring, item, spacing: spaceBetween(room.width, item, count), text: size };
}

/** The rows of the list, which take the whole width. */
export function rowSizes(room: Room, count: number, text: number): RowSizes {
  const height = Math.min(40, Math.floor(room.height / Math.max(1, count)));
  return { width: room.width, height, icon: Math.min(24, Math.round(height * 0.66)), text: Math.max(8, Math.min(text, Math.round(height * 0.55))) };
}

/**
 * A size given as a style. Clutter keeps an outdated measure of what holds an actor whose `width` changes twice before
 * it is laid out.
 */
export function sizeStyle(width: number, height: number): string {
  return `width: ${width}px; height: ${height}px;`;
}

/** The place of a device in its row: a repeated block does not space its items. */
export function itemStyle(width: number, spacing: number, index: number): string {
  return `width: ${width}px; margin-left: ${index > 0 ? spacing : 0}px;`;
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
