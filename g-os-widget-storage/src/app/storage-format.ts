/** Formats of the storage widget, kept apart from GJS so they can be tested with Node. */

import type { CompactFormat, CompactView } from '../../../g-os/types/compact-view.js';

/** Capacity of a disk, in bytes. */
export interface DiskStats {
  readonly total: number;
  readonly free: number;
}

/** What the widget shows for one reading of the disk. */
export interface StorageView {
  /** The value of the card. */
  readonly valueText: string;
  /** The ring, from 0 to 100. */
  readonly ring: number;
  readonly ringLabel: string;
  readonly totalText: string;
  readonly pathText: string;
  /** Little room is left: to be noticed. */
  readonly full: boolean;
}

/** The text shown before the first reading. */
export const STORAGE_LOADING = 'Disque…';

/** The text shown when the disk cannot be read. */
export const STORAGE_UNAVAILABLE = 'Disque indisponible';

/** From this share in use, the disk is nearly full. */
const NEARLY_FULL = 90;

/** The share of the disk in use, from 0 to 100. */
export function usedPercent(stats: DiskStats): number {
  return stats.total > 0 ? Math.min(100, Math.round(Math.max(0, stats.total - stats.free) / stats.total * 100)) : 0;
}

/** « 8,9 Gio », and « 310 Gio » without its decimal: the line under the value would be cut. */
function shortSize(text: string): string {
  return text.replace(/^(\d+)\.(\d+)/, (_all, whole: string, decimals: string) =>
    (whole.length > 1 ? String(Math.round(Number(`${whole}.${decimals}`))) : `${whole},${decimals}`));
}

/** The texts and the ring for one reading. */
export function storageView(stats: DiskStats, path: string, formatBytes: (bytes: number) => string): StorageView {
  const percent = usedPercent(stats);
  const size = (bytes: number) => shortSize(formatBytes(bytes));
  return {
    valueText: size(stats.free),
    ring: percent,
    ringLabel: `${percent} %`,
    totalText: `libres sur ${size(stats.total)}`,
    pathText: percent >= NEARLY_FULL ? 'Presque plein' : path === '~' ? 'Dossier personnel' : path,
    full: percent >= NEARLY_FULL,
  };
}

/** What g-os shows in the bar and in the Dock. */
export function storageCompact(view: StorageView, format: CompactFormat): CompactView {
  const text = view.ringLabel;
  const { ring, full: alert } = view;
  if (format === 'line') return { pictures: [{ icon: 'drive-harddisk-symbolic', text, alert }] };
  return { pictures: [{ ring, text: format === 'large' ? text.replace(' %', '') : text, alert }], title: view.valueText, detail: view.totalText.replace(/^libres /, '') };
}

/** The size of the ring, in pixels, on a card of this size: beside the texts, and under the title. */
export function ringSize(width: number, height: number): number {
  return Math.max(56, Math.min(120, width - 166, height - 58));
}
