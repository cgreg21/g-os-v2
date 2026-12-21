/** The inline St style of each element, and the fit of the text to the widget. Pure TypeScript for Node tests. */
import type { ElementStyle, LayoutSettings } from './reclock-config.ts';

export const SCALE_MIN = 0.1;
export const SCALE_MAX = 8;

export interface Rgba {
  readonly red: number;
  readonly green: number;
  readonly blue: number;
  /** 0 to 1. */
  readonly alpha: number;
}

/** A #rrggbb or #rrggbbaa colour; null when the value is not one. */
export function parseColor(value: string): Rgba | null {
  const match = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(value.trim());
  if (!match) return null;
  const hex = match[1]!;
  return {
    red: Number.parseInt(hex.slice(0, 2), 16),
    green: Number.parseInt(hex.slice(2, 4), 16),
    blue: Number.parseInt(hex.slice(4, 6), 16),
    alpha: match[2] ? Number.parseInt(match[2], 16) / 255 : 1,
  };
}

/** A CSS rgba() colour, its alpha multiplied by `opacity` (0 to 100). White when the colour is invalid. */
export function cssColor(value: string, opacity = 100): string {
  const color = parseColor(value) ?? { red: 255, green: 255, blue: 255, alpha: 1 };
  const alpha = Math.round(color.alpha * Math.min(100, Math.max(0, opacity))) / 100;
  return `rgba(${color.red}, ${color.green}, ${color.blue}, ${alpha})`;
}

const px = (value: number): string => `${Math.round(value * 100) / 100}px`;

/**
 * The inline style of a text element, at `scale`: sizes, spacing and shadow grow with the text, so a fitted
 * widget keeps its proportions.
 */
export function textStyle(style: ElementStyle, scale: number): string {
  const declarations = [
    `font-size: ${px(Math.max(1, style.size * scale))}`,
    `color: ${cssColor(style.color, style.opacity)}`,
    `font-weight: ${style.weight}`,
    `font-style: ${style.italic ? 'italic' : 'normal'}`,
    `letter-spacing: ${px(style.spacing * scale)}`,
  ];
  if (style.font) declarations.push(`font-family: "${style.font}"`);
  if (style.shadow) {
    declarations.push(`text-shadow: ${px(style.shadowX * scale)} ${px(style.shadowY * scale)} ${px(style.shadowBlur * scale)} ${cssColor(style.shadowColor)}`);
  }
  return `${declarations.join('; ')};`;
}

/** Inline style of the root: the margin around the elements. */
export function rootStyle(layout: LayoutSettings): string {
  return `padding: ${px(layout.padding)};`;
}

/** The part of the natural size that does not scale with the text: margins and the gaps between elements. */
export function fixedSize(layout: LayoutSettings, count: number): { width: number; height: number } {
  const gaps = layout.gap * Math.max(0, count - 1);
  return {
    width: 2 * layout.padding + (layout.row ? gaps : 0),
    height: 2 * layout.padding + (layout.row ? 0 : gaps),
  };
}

/**
 * Scale that fits the content in the allocated size.
 * `naturalSize` is the content's preferred size at `currentScale` (margins and gaps included), `allocated` the
 * actor's size. The text is linear in its size, so the scalable part at scale 1 is the measure minus `fixed`,
 * divided by `currentScale`. Returns null when there is no room to measure.
 */
export function fitScale(
  naturalSize: { width: number; height: number },
  allocated: { width: number; height: number },
  currentScale: number,
  fixed: { width: number; height: number },
): number | null {
  const contentW = (naturalSize.width - fixed.width) / currentScale;
  const contentH = (naturalSize.height - fixed.height) / currentScale;
  const availW = allocated.width - fixed.width;
  const availH = allocated.height - fixed.height;
  if (contentW <= 0 || contentH <= 0 || availW <= 0 || availH <= 0) return null;
  const fitted = Math.min(availW / contentW, availH / contentH);
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, fitted));
}

/**
 * The natural size of the whole content, margins and gaps included, from the sizes of its elements at the current
 * scale: a row adds the widths and keeps the tallest element, a column adds the heights and keeps the widest.
 */
export function contentSize(items: readonly { width: number; height: number }[], layout: LayoutSettings): { width: number; height: number } {
  let width = 0;
  let height = 0;
  for (const item of items) {
    width = layout.row ? width + item.width : Math.max(width, item.width);
    height = layout.row ? Math.max(height, item.height) : height + item.height;
  }
  const fixed = fixedSize(layout, items.length);
  return { width: width + fixed.width, height: height + fixed.height };
}
