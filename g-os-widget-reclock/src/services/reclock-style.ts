/** The inline St style of each element, and the fit of the text to the widget. Pure TypeScript for Node tests. */
import { clamp, cssColor } from 'gnome-extension-framework/runtime';
import type { ElementStyle, LayoutSettings } from './reclock-config.ts';

export const SCALE_MIN = 0.1;
export const SCALE_MAX = 8;

const px = (value: number): string => `${Math.round(value * 100) / 100}px`;

/**
 * The inline style of a text element, at `scale`: sizes, spacing and shadow grow with the text, so a fitted
 * widget keeps its proportions. With the blur `behind` the letters, only a part of the colour stays, as a tint.
 */
export function textStyle(style: ElementStyle, scale: number, behind = false): string {
  const declarations = [
    `font-size: ${px(Math.max(1, style.size * scale))}`,
    `color: ${cssColor(style.color, behind ? style.opacity * style.blurTint / 100 : style.opacity)}`,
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

/** Inline style of the box of the elements: the margin around them. */
export function marginStyle(layout: LayoutSettings): string {
  return `padding: ${px(layout.padding)};`;
}

/** The part of the natural size that does not scale with the text: margins and the gaps between elements. */
export function fixedSize(layout: LayoutSettings): { width: number; height: number } {
  const gaps = layout.gaps.reduce((sum, gap) => sum + gap, 0);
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
  return clamp(fitted, SCALE_MIN, SCALE_MAX);
}
