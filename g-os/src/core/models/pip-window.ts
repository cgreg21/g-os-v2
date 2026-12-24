/** Firefox's Picture-in-Picture window, identified by its WM class (or Wayland app id) and its localized title. */
import { clamp } from 'gnome-extension-framework/runtime';

const FIREFOX_CLASSES = ['firefox', 'org.mozilla.firefox'];
const PIP_TITLES = /^(picture-in-picture|image dans l['’]image|incrustation vid[ée]o)$/i;

/** True when a window is a Firefox Picture-in-Picture window. Pure: no GNOME Shell import, so tests can run it. */
export function isFirefoxPipWindow(wmClass: string | null | undefined, title: string | null | undefined): boolean {
  return FIREFOX_CLASSES.includes((wmClass ?? '').trim().toLowerCase()) && PIP_TITLES.test((title ?? '').trim());
}

/** The look of the Firefox PiP windows, read from the settings. */
export interface PipLook {
  shadow: boolean;
  shadowStrength: number;
  roundCorners: boolean;
  radius: number;
}

/** Where a new PiP window is placed: index 0 leaves it where mutter put it, the others are screen corners. */
export const PIP_CORNERS = ['none', 'top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;
export type PipCorner = (typeof PIP_CORNERS)[number];

export interface PipRect { x: number; y: number; width: number; height: number; }

/**
 * The position of a window of `size` in a corner of `area` (the work area of its monitor), kept `margin` px away
 * from the edges. Null when the window is left in place.
 */
export function pipCornerPosition(corner: PipCorner, area: PipRect, size: { width: number; height: number }, margin = 16): { x: number; y: number } | null {
  if (corner === 'none') return null;
  const left = area.x + margin;
  const right = area.x + area.width - size.width - margin;
  const top = area.y + margin;
  const bottom = area.y + area.height - size.height - margin;
  return {
    x: corner.endsWith('left') ? left : right,
    y: corner.startsWith('top') ? top : bottom,
  };
}

/** The corner radius, in logical pixels, that fits inside a window of this size. */
export function pipCornerRadius(radius: number, width: number, height: number): number {
  const requested = Number.isFinite(radius) ? Math.max(0, radius) : 0;
  return Math.min(requested, Math.max(0, Math.min(width, height) / 2));
}

/** The CSS of the shadow: `strength` is a percentage (0 to 100), the shadow follows the window's corners. */
export function pipShadowStyle(strength: number, radius: number): string {
  const percent = Number.isFinite(strength) ? clamp(strength, 0, 100) : 0;
  const alpha = (percent / 100).toFixed(2);
  return `background-color: transparent; border-radius: ${radius}px; box-shadow: 0px 8px 28px rgba(0, 0, 0, ${alpha});`;
}
