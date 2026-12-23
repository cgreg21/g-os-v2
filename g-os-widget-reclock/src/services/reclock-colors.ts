/** The colour of a text on the part of the wallpaper it covers. Pure TypeScript for Node tests. */
import { parseColor } from './reclock-style.ts';

/** `Choisies` keeps the colours of the configuration, `Contraste` is light or dark, `Teintes` also takes the hue of the wallpaper. */
export type ColorMode = 'Choisies' | 'Contraste' | 'Teintes';

const LIGHT = '#f5f5f7';
const DARK = '#1c1c1e';
/** The contrast a text needs to be read easily (WCAG AA). */
const CONTRAST = 4.5;
/** Below it, a wallpaper is grey: its hue means nothing. */
const COLOURED = 0.04;

type Channels = readonly [red: number, green: number, blue: number];

const channels = (color: string): Channels => {
  const { red, green, blue } = parseColor(color) ?? { red: 0, green: 0, blue: 0 };
  return [red / 255, green / 255, blue / 255];
};

const toHex = (values: Channels): string => `#${values.map((value) => Math.round(value * 255).toString(16).padStart(2, '0')).join('')}`;

export function luminance(color: string): number {
  const [red, green, blue] = channels(color).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)) as unknown as Channels;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** From 1, the same, to 21, black on white. */
export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((one, other) => one - other) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

function hsl(hue: number, saturation: number, lightness: number): string {
  const amplitude = saturation * Math.min(lightness, 1 - lightness);
  const channel = (offset: number) => {
    const turn = (offset + hue * 12) % 12;
    return lightness - amplitude * Math.max(-1, Math.min(turn - 3, 9 - turn, 1));
  };
  return toHex([channel(0), channel(8), channel(4)]);
}

/** The hue of a colour, from 0 to 1, and how far it is from grey. */
function hueOf(color: string): { hue: number; chroma: number } {
  const [red, green, blue] = channels(color);
  const high = Math.max(red, green, blue);
  const chroma = high - Math.min(red, green, blue);
  if (chroma === 0) return { hue: 0, chroma };
  const sixth = high === red ? (green - blue) / chroma : high === green ? 2 + (blue - red) / chroma : 4 + (red - green) / chroma;
  return { hue: ((sixth + 6) % 6) / 6, chroma };
}

/** The colour of a text over `behind`, the average colour of what it covers. */
export function adaptedColor(mode: ColorMode, behind: string): string {
  const light = contrast(LIGHT, behind) >= contrast(DARK, behind);
  const plain = light ? LIGHT : DARK;
  const { hue, chroma } = hueOf(behind);
  if (mode !== 'Teintes' || chroma < COLOURED) return plain;
  // A tint of the wallpaper, light on dark or dark on light, pushed away from it until it can be read.
  const saturation = light ? 0.85 : 0.7;
  for (let step = 0; step <= 10; step++) {
    const color = hsl(hue, saturation, light ? 0.8 + step * 0.02 : 0.24 - step * 0.024);
    if (contrast(color, behind) >= CONTRAST) return color;
  }
  return light ? '#ffffff' : '#000000';
}
