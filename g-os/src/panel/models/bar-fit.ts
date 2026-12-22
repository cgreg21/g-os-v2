/** Where a widget goes in its top bar item: its own size, and the scale that brings it down to the bar. */
export interface BarFit {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  /** Width the item takes in the bar. */
  readonly itemWidth: number;
}

/**
 * Fits a widget of a natural size to the bar height. A taller widget is scaled down, a smaller one fills the height,
 * so every widget of the bar has the same height. A widget without a natural width takes a square.
 */
export function barFit(naturalWidth: number, naturalHeight: number, barHeight: number): BarFit {
  const height = Math.max(naturalHeight, barHeight);
  const width = naturalWidth > 0 ? naturalWidth : height;
  const scale = barHeight / height;
  return { width, height, scale, itemWidth: Math.ceil(width * scale) };
}
