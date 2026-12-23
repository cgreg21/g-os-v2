/** What the wallpaper looks like under a part of the screen, kept apart from GJS so it can be tested with Node. */
import type { Pixels } from '../../common/models/accents.ts';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type Rgb = readonly [red: number, green: number, blue: number];

/** `picture-options` of GNOME, as numbers of GDesktopEnums.BackgroundStyle. */
export const STYLE = { NONE: 0, WALLPAPER: 1, CENTERED: 2, SCALED: 3, STRETCHED: 4, ZOOM: 5, SPANNED: 6 } as const;

/** A wallpaper as it is drawn on a monitor. */
export interface Backdrop {
  /** A small copy of the picture; none when there is only a colour. */
  readonly pixels: Pixels | null;
  /** The real size of the picture. */
  readonly size: { readonly width: number; readonly height: number };
  readonly style: number;
  readonly monitor: Rect;
  /** All the monitors together, for a picture that spans them. */
  readonly screen: Rect;
  readonly scale: number;
  /** Around and behind the picture. */
  readonly color: Rgb;
}

/** Points read across a part of the screen: enough for its average colour. */
const COLUMNS = 24;
const ROWS = 16;

/** The light of each value of a channel. */
const LINEAR = Array.from({ length: 256 }, (_none, value) => {
  const part = value / 255;
  return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
});
const encoded = (value: number): number => Math.round(255 * (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055));

/** Where the Shell draws the whole picture, in the coordinates of the stage. */
export function pictureArea({ size, style, monitor, screen, scale }: Omit<Backdrop, 'pixels' | 'color'>): Rect {
  if (style === STYLE.STRETCHED) return monitor;
  if (style === STYLE.WALLPAPER) return { x: monitor.x, y: monitor.y, width: size.width * scale, height: size.height * scale };
  const frame = style === STYLE.SPANNED ? screen : monitor;
  const ratios = [frame.width / size.width, frame.height / size.height] as const;
  const zoom = style === STYLE.CENTERED ? scale : style === STYLE.SCALED ? Math.min(...ratios) : Math.max(...ratios);
  const [width, height] = [size.width * zoom, size.height * zoom];
  return { x: frame.x + (frame.width - width) / 2, y: frame.y + (frame.height - height) / 2, width, height };
}

/** The average colour under a part of the screen, in linear light: it is as light as what it stands for. */
export function colorUnder(area: Rect, backdrop: Backdrop): Rgb {
  const { pixels, color, style } = backdrop;
  if (!pixels || style === STYLE.NONE) return color;
  const picture = pictureArea(backdrop);
  const total = [0, 0, 0];
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      let x = (area.x + area.width * (column + 0.5) / COLUMNS - picture.x) / picture.width;
      let y = (area.y + area.height * (row + 0.5) / ROWS - picture.y) / picture.height;
      if (style === STYLE.WALLPAPER) [x, y] = [x - Math.floor(x), y - Math.floor(y)];
      const inside = x >= 0 && x < 1 && y >= 0 && y < 1;
      const at = Math.floor(y * pixels.height) * pixels.rowstride + Math.floor(x * pixels.width) * pixels.channels;
      const alpha = !inside ? 0 : pixels.channels === 4 ? pixels.bytes[at + 3]! / 255 : 1;
      for (let channel = 0; channel < 3; channel++) {
        total[channel]! += LINEAR[inside ? pixels.bytes[at + channel]! : 0]! * alpha + LINEAR[color[channel]!]! * (1 - alpha);
      }
    }
  }
  return total.map((sum) => encoded(sum / (COLUMNS * ROWS))) as unknown as Rgb;
}
