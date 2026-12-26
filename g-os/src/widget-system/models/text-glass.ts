/** The common options that cut the texts of a desktop widget in frosted glass. */
export interface TextGlass {
  /** The blur behind the letters, in pixels. */
  readonly radius: number;
  /** The part of the colour of the text that stays over it, from 0 to 1. */
  readonly tint: number;
}

/** The size of the letters, in pixels, up to which a text stays as it is, and from which it is all glass. */
const SMALL = 16;
const LARGE = 32;

/** The part of its colour that a text keeps: the strokes of small letters are too thin to show a blur, they would only fade. */
export function tintOf(size: number, tint: number): number {
  const glass = Math.min(1, Math.max(0, (size - SMALL) / (LARGE - SMALL)));
  return 1 - glass * (1 - tint);
}

/** What the configuration of a widget asks for; null for ordinary texts. */
export function textGlass(config: Readonly<Record<string, unknown>>, manifest: { readonly textGlass?: boolean } | undefined): TextGlass | null {
  if (config['text-glass'] !== true || manifest?.textGlass === false) return null;
  return { radius: Number(config['text-glass-radius']), tint: Number(config['text-glass-tint']) / 100 };
}
