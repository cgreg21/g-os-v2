/** What every blur of g-os looks like, as a glass: its tint, its light and its grain. */
import type { Rgb } from '../../wallpaper/models/backdrop.ts';
import type { Liquid } from './liquid-glass.ts';

export interface GlassLook {
  /** From 0 to 255. */
  readonly tint: Rgb;
  /** How much of the tint covers the blur, from 0 to 1. */
  readonly strength: number;
  /** Factors: 1 leaves the blur as it is. */
  readonly brightness: number;
  readonly saturation: number;
  /** A factor of the grain of GNOME: 0 for none. */
  readonly grain: number;
  /** The rim of a thick glass; null for a flat one. */
  readonly liquid: Liquid | null;
}

/** The blur of GNOME, as it is. */
export const PLAIN_GLASS: GlassLook = { tint: [0, 0, 0], strength: 0, brightness: 1, saturation: 1, grain: 1, liquid: null };

/** The choices of `glass-tint`. */
export const TINT = { NONE: 0, CHOSEN: 1, ACCENT: 2, WALLPAPER: 3 } as const;

/** The look given by the settings, in per cent; no tint while its colour is not known. */
export function glassLook(percent: { strength: number; brightness: number; saturation: number; grain: number }, tint: Rgb | null,
  liquid: Liquid | null = null): GlassLook {
  const [strength, brightness, saturation, grain] = [percent.strength, percent.brightness, percent.saturation, percent.grain].map((value) => Math.max(0, value / 100)) as [number, number, number, number];
  return { tint: tint ?? PLAIN_GLASS.tint, strength: tint ? Math.min(1, strength) : 0, brightness, saturation, grain, liquid };
}

/** The look of each of `count` blurs that cover one another, so that together they have the one of a single blur. */
export function sharedGlass(look: GlassLook, count: number): GlassLook {
  const share = (factor: number) => factor ** (1 / count);
  return { ...look, strength: 1 - share(1 - look.strength), brightness: share(look.brightness), saturation: share(look.saturation) };
}
