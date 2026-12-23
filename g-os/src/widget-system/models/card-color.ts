/** The colour of the card of a widget, kept apart from GJS so it can be tested with Node. */
import type { Rgb } from '../../wallpaper/models/backdrop.ts';

export interface CardColor {
  readonly rgb: Rgb;
  /** 0 to 1. */
  readonly alpha: number;
}

/** The theme card is slightly transparent so that the wallpaper shows through and blurs. */
const ACCENT_ALPHA = 0.8;

/** The theme card has the GNOME accent colour. */
export function cardColor(config: Readonly<Record<string, unknown>>, accent: Rgb): CardColor {
  const style = config['background-style'];
  if (style === 'transparent') return { rgb: [0, 0, 0], alpha: 0 };
  if (style !== 'custom') return { rgb: accent, alpha: ACCENT_ALPHA };
  const color = config['background-color'];
  const match = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})([\da-f]{2})?$/i.exec(typeof color === 'string' ? color : '');
  if (!match) return { rgb: [57, 120, 200], alpha: 1 };
  const [red, green, blue, alpha = 255] = match.slice(1).filter(Boolean).map((channel) => Number.parseInt(channel, 16));
  return { rgb: [red!, green!, blue!], alpha: alpha / 255 };
}

export const cardStyle = ({ rgb, alpha }: CardColor): string =>
  `background-color: rgba(${rgb.join(', ')}, ${alpha.toFixed(3)}); background-image: none; background-gradient-direction: none;`;

/** The colour seen through a card, as #rrggbb. */
export const seenThrough = ({ rgb, alpha }: CardColor, behind: Rgb): string =>
  `#${rgb.map((value, channel) => Math.round(value * alpha + behind[channel]! * (1 - alpha)).toString(16).padStart(2, '0')).join('')}`;
