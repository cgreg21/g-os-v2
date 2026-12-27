import type { CompactControl, CompactView } from '../../../types/compact-view.js';

/** Around a picture, beside the texts of the large format. */
const MARGIN = 4;
/** g-os draws a widget of the Dock at this height at least, and shrinks it for a smaller Dock. */
const LOWEST = 40;
/** The paddings of the stylesheet, on both sides of the texts, and on both sides of a control. */
const PADDING = 22;
const CONTROL_MARGIN = 2;
/** The size of the text of a view at rest, in the stylesheet. */
const EM = 16;
/** For a text alone, in a ring or under an icon: its room and its largest size, as shares of the picture. */
const TEXT_ROOMS = {
  plain: { room: 0.84, largest: 0.5 },
  ring: { room: 0.66, largest: 0.36 },
  icon: { room: 0.84, largest: 0.3 },
} as const;
/** The width of a character and the height of a line, for a text of one pixel. */
const CHARACTER = 0.6;
const LINE = 1.2;

/** Where a picture is: in the bar, beside the texts of the large format, or alone in the square one. */
export type PicturePlace = 'line' | 'large' | 'square';

export interface CompactSizes {
  readonly picture: number;
  readonly radius: number;
  readonly title: number;
  readonly detail: number;
  /** The title of a tile without a picture. */
  readonly alone: number;
  readonly control: number;
  /** The button over the picture of the square format. */
  readonly over: number;
}

/**
 * Sizes in the Dock, in pixels, for the size of its icons, the length of the tile in icons and the number of controls.
 * A picture fills the square format, whose card has corners of 12 px.
 */
export function compactSizes(iconSize: number, square: boolean, length: number, controls: number): CompactSizes {
  const height = Math.max(LOWEST, iconSize);
  const picture = square ? height : height - MARGIN * 2;
  const side = height * length - picture - PADDING;
  return {
    picture,
    radius: square ? 12 : 8,
    title: Math.max(12, Math.round(height * 0.27)),
    detail: Math.max(10, Math.round(height * 0.22)),
    alone: Math.round(height * 0.4),
    control: Math.min(32, Math.round(picture * 0.64), Math.floor(side / Math.max(1, controls)) - CONTROL_MARGIN * 2),
    over: Math.round(picture * 0.6),
  };
}

/** The largest size, in pixels, at which a text of one or more lines fits in a picture of this size. */
export function pictureTextSize(text: string, size: number, place: keyof typeof TEXT_ROOMS): number {
  const lines = text.split('\n');
  const { largest } = TEXT_ROOMS[place];
  const room = size * TEXT_ROOMS[place].room;
  const longest = Math.max(1, ...lines.map((line) => [...line].length));
  return Math.max(8, Math.floor(Math.min(size * largest, room / (longest * CHARACTER), room / (lines.length * LINE))));
}

/** The classes of a compact view drawn `zoom` times larger, for the ones it has: to be set at once, each change styles it all. */
export function zoomClasses(classes: string, zoom: number): string {
  const others = classes.split(/\s+/).filter((name) => name && !name.startsWith('g-os-compact-zoom-'));
  return [...others, ...zoom > 1 ? [`g-os-compact-zoom-${zoom}`] : []].join(' ');
}

/** A text size of the large format, for the `em` of the stylesheet: it grows with the view, and keeps its own style. */
export function textSize(pixels: number): string {
  return `font-size: ${pixels / EM}em;`;
}

/** The same for the size of a picture and its corners, over the ones in pixels. */
export function pictureBox(size: number, radius: number): string {
  return `width: ${size / EM}em; height: ${size / EM}em; border-radius: ${radius / EM}em;`;
}

/** The tooltip of the tile, and its name for a screen reader. */
export function compactName({ name, title, detail }: CompactView): string {
  return name ?? [title, detail].filter(Boolean).join(' — ');
}

/** The one control there is room for. */
export function primaryControl({ controls = [] }: CompactView): CompactControl | null {
  const control = controls.find(({ primary }) => primary);
  return control && control.enabled !== false ? control : null;
}

/** The size of an icon in its picture: all of it in the bar, less in a ring or above a text. In full colour, it has no frame. */
export function glyphSize(size: number, place: PicturePlace, { ring, text, colored }: { ring: boolean; text: boolean; colored: boolean }): number {
  if (place === 'line' && !ring) return size - 2;
  return Math.round(size * (ring ? 0.42 : text ? colored ? 0.56 : 0.46 : colored ? 0.9 : place === 'square' ? 0.58 : 0.5));
}
