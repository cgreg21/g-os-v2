/** The measures of the pile of a Dock folder. Plain data, so they can be tested with Node. */

import { clamp } from 'gnome-extension-framework/runtime';

/** The widest name, and the narrowest one kept when the Dock icon is close to the edge of the screen. */
const NAME_MAX = 260;
const NAME_MIN = 80;
/** Between the name and its icon. */
export const NAME_GAP = 10;
/** Right of each icon, for the dot of a running application: every row has it, so that the icons stay in line. */
export const DOT_SPACE = 16;
/** Around the rows: the shadow of the names needs it. */
export const PILE_MARGIN = 10;
/** What a text needs above and below it, on its background. */
const NAME_HEIGHT = 16;
/**
 * The background of a menu hides nearly all of the blur behind something as small as a name. This one lets it show, and
 * a light text on a dark background still has a contrast of 4.5 over a white wallpaper.
 */
const NAME_FILL = 0.7;
/** Left free above the pile. */
const HEADROOM = 200;

export interface PileOptions {
  readonly 'icon-size': number;
  readonly 'text-size': number;
  readonly spacing: number;
}

/** The room of a name left of an icon centred at `centre`, on a screen that starts at `left`. */
export function nameRoom(centre: number, left: number, iconSize: number): number {
  return Math.round(clamp(centre - left - iconSize / 2 - NAME_GAP - 2 * PILE_MARGIN, NAME_MIN, NAME_MAX));
}

export function rowHeight(options: PileOptions): number {
  return Math.max(options['icon-size'], options['text-size'] + NAME_HEIGHT);
}

/** How many rows are seen, and the height they scroll in: 0 when they all fit. A row cut in two tells that others follow. */
export function pileExtent(rows: number, options: PileOptions, screenHeight: number): { seen: number; scroll: number } {
  const step = rowHeight(options) + options.spacing;
  const room = Math.max(1, Math.floor((screenHeight - HEADROOM) / step));
  return rows <= room ? { seen: rows, scroll: 0 } : { seen: room, scroll: Math.round((room - 0.5) * step) + PILE_MARGIN };
}

/** Where the icons are along the width of the popup, from 0 to 1: that point goes over the Dock icon. */
export function iconAlignment(width: number, iconSize: number): number {
  return width > 0 ? (width - PILE_MARGIN - DOT_SPACE - iconSize / 2) / width : 0.5;
}

/** The background of a blurred name, from the colour of the theme (0 to 255 each); null to leave it as it is. */
export function nameFill({ red, green, blue, alpha }: { red: number; green: number; blue: number; alpha: number }): string | null {
  // A theme that wants no transparency has no blur either.
  return alpha < 255 && alpha > Math.round(NAME_FILL * 255) ? `rgba(${red}, ${green}, ${blue}, ${NAME_FILL})` : null;
}
