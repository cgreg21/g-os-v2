import type { WidgetManifest } from './contract.ts';
import type { WidgetTarget } from './targets.ts';

/** The dock formats a widget can be shown in: a large button, or a 1x1 square. */
export const DOCK_FORMATS = ['large', 'square'] as const;

/** Capture of a top bar widget. */
export const TOPBAR_PREVIEW = 'topbar';

/** The default desktop size of a widget, as the prefs use it when a manifest gives none. */
const DEFAULT_SIZE = { columns: 7, rows: 4 };

/**
 * Keys of the captures a widget must provide, in `previews`: one per desktop size it supports (its default
 * size and the sizes listed in `sizes.desktop`), and one per dock format when it targets the Dock.
 */
export function requiredPreviewKeys(manifest: WidgetManifest, only?: WidgetTarget): string[] {
  const keys: string[] = [];
  const wants = (target: WidgetTarget) => (only === undefined || only === target) && manifest.targets.includes(target);
  if (wants('desktop')) {
    const size = manifest.size ?? DEFAULT_SIZE;
    const sizes = new Set([`${size.columns}x${size.rows}`, ...(manifest.sizes?.desktop ?? [])]);
    for (const value of sizes) keys.push(`desktop/${value}`);
  }
  if (wants('dock')) for (const format of DOCK_FORMATS) keys.push(`dock/${format}`);
  // The top bar has one format: its height is the height of the bar.
  if (wants('topbar')) keys.push(TOPBAR_PREVIEW);
  return keys;
}

/** The required capture keys that the manifest does not map to a file. */
export function missingPreviews(manifest: WidgetManifest, only?: WidgetTarget): string[] {
  return requiredPreviewKeys(manifest, only).filter((key) => !manifest.previews?.[key]);
}

/** The capture of a key, relative to the widget folder, when the widget provides it. */
export function previewPath(manifest: WidgetManifest, key: string): string | undefined {
  return manifest.previews?.[key];
}
