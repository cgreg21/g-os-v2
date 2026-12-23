/** The colours of a widget on the part of the wallpaper it covers, kept apart from GJS so they can be tested with Node. */
import type { Rgb } from '../../wallpaper/models/backdrop.ts';
import type { ConfigurationField } from './instances.ts';

/** The common option of the widgets: as they are, light or dark, or a tint of the wallpaper. */
export const ADAPTIVE = 'adaptive-colors';
export const AS_CHOSEN = 'Choisies';
export type ColorMode = typeof AS_CHOSEN | 'Contraste' | 'Teintes';

const LIGHT: Rgb = [245, 245, 247];
const DARK: Rgb = [28, 28, 30];
/** The contrast a text needs to be read easily (WCAG AA), and the one of a large text or of an icon. */
const CONTRAST = 4.5;
const CONTRAST_LARGE = 3;
/** Below it, a wallpaper is grey: its hue means nothing. */
const COLOURED = 0.04;
/** Above it, a colour of a widget has a meaning, like a warning: it is kept. */
const VIVID = 0.15;

function luminance(color: Rgb): number {
  const [red, green, blue] = color.map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  }) as unknown as Rgb;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** From 1, the same, to 21, black on white. */
export function contrast(a: Rgb, b: Rgb): number {
  const [one, other] = [luminance(a), luminance(b)];
  return (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);
}

function fromHsl(hue: number, saturation: number, lightness: number): Rgb {
  const amplitude = saturation * Math.min(lightness, 1 - lightness);
  const channel = (offset: number) => {
    const turn = (offset + hue * 12) % 12;
    return Math.round(255 * (lightness - amplitude * Math.max(-1, Math.min(turn - 3, 9 - turn, 1))));
  };
  return [channel(0), channel(8), channel(4)];
}

/** Hue, saturation and lightness from 0 to 1, and how far the colour is from grey. */
function toHsl(color: Rgb): { hue: number; saturation: number; lightness: number; chroma: number } {
  const [red, green, blue] = color.map((value) => value / 255) as unknown as Rgb;
  const high = Math.max(red, green, blue);
  const chroma = high - Math.min(red, green, blue);
  const lightness = high - chroma / 2;
  if (chroma === 0) return { hue: 0, saturation: 0, lightness, chroma };
  const sixth = high === red ? (green - blue) / chroma : high === green ? 2 + (blue - red) / chroma : 4 + (red - green) / chroma;
  return { hue: ((sixth + 6) % 6) / 6, saturation: chroma / (1 - Math.abs(2 * lightness - 1)), lightness, chroma };
}

/** The first of ten steps from a lightness towards white or black that can be read over `behind`. */
function readable(hue: number, saturation: number, start: number, light: boolean, behind: Rgb, wanted: number): Rgb {
  for (let step = 0; step < 10; step++) {
    const color = fromHsl(hue, saturation, start + ((light ? 1 : 0) - start) * step / 10);
    if (contrast(color, behind) >= wanted) return color;
  }
  return light ? [255, 255, 255] : [0, 0, 0];
}

const lightOver = (behind: Rgb): boolean => contrast(LIGHT, behind) >= contrast(DARK, behind);

/** Whether the texts are light: like the rest of the widget, unless that could not be read over `behind`. */
function isLight(behind: Rgb, around: Rgb): boolean {
  const light = lightOver(around);
  return contrast(light ? LIGHT : DARK, behind) >= CONTRAST_LARGE ? light : lightOver(behind);
}

/** Whether the texts of a widget over `around` are dark: their shadow is then light. */
export const isDarkText = (around: Rgb): boolean => !lightOver(around);

/**
 * The colour that takes the place of `own` over `behind`, the average colour of what it covers; `around` is the one
 * under the whole widget, which gives the same hue to all its texts. White, black and greys follow the wallpaper; a vivid
 * colour stays, lighter or darker if it could not be read.
 */
export function adaptedColor(mode: ColorMode, own: Rgb, behind: Rgb, around: Rgb): Rgb {
  const { hue, saturation, lightness, chroma } = toHsl(own);
  if (chroma >= VIVID) return contrast(own, behind) >= CONTRAST_LARGE ? own : readable(hue, saturation, lightness, lightOver(behind), behind, CONTRAST_LARGE);
  const light = isLight(behind, around);
  const tint = toHsl(around);
  if (mode !== 'Teintes' || tint.chroma < COLOURED) return light ? LIGHT : DARK;
  return readable(tint.hue, light ? 0.85 : 0.7, light ? 0.8 : 0.24, light, behind, CONTRAST);
}

/** The configuration while the colours are adapted: a colour that is not offered then is white, so that it is replaced. */
export function withoutChosenColors<T extends Readonly<Record<string, unknown>>>(fields: readonly ConfigurationField[], config: T): T {
  const hidden = fields.filter(({ type, when }) => type === 'color' && when?.[ADAPTIVE] === AS_CHOSEN);
  return { ...config, ...Object.fromEntries(hidden.map(({ key }) => [key, '#ffffff'])) };
}
