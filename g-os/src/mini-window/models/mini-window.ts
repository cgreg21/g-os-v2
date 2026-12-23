import { signal } from 'gnome-extension-framework/runtime';
import { PIP_CORNERS, pipCornerPosition, type PipRect } from '../../core/models/pip-window.ts';

/** The size of the small view is that of its longest side, so that a tall window is not cut down to a strip. */
export const MIN_SIZE = 160;
export const MAX_SIZE = 800;

/** A small view of a window: its size, and where the window's surface goes in it. */
export interface MiniLayout {
  readonly width: number;
  readonly height: number;
  readonly clone: PipRect;
}

/** `surface` is what the window draws: its frame, and the shadow around it that is left out. */
export function miniLayout(frame: PipRect, surface: PipRect, size: number): MiniLayout {
  const scale = Math.min(1, size / Math.max(1, frame.width, frame.height));
  return {
    width: Math.max(1, Math.round(frame.width * scale)),
    height: Math.max(1, Math.round(frame.height * scale)),
    clone: { x: (surface.x - frame.x) * scale, y: (surface.y - frame.y) * scale, width: surface.width * scale, height: surface.height * scale },
  };
}

export const clampSize = (size: number): number => Math.round(Math.min(MAX_SIZE, Math.max(MIN_SIZE, size)));

/** The number of the corner of `area` that is the nearest to the middle of `view`, as in the settings. */
export function nearestCorner(area: PipRect, view: PipRect): number {
  const bottom = view.y + view.height / 2 > area.y + area.height / 2;
  const right = view.x + view.width / 2 > area.x + area.width / 2;
  return PIP_CORNERS.indexOf(`${bottom ? 'bottom' : 'top'}-${right ? 'right' : 'left'}`);
}

/** Where the view goes in a corner; an unknown one is the last, at the bottom right. */
export const cornerPosition = (corner: number, area: PipRect, size: { width: number; height: number }, margin: number): { x: number; y: number } =>
  pipCornerPosition(PIP_CORNERS[corner] ?? 'none', area, size, margin) ?? pipCornerPosition('bottom-right', area, size, margin)!;

/** What the view shows. */
export class MiniWindowState {
  readonly layout = signal<MiniLayout>({ width: 1, height: 1, clone: { x: 0, y: 0, width: 1, height: 1 } });
  readonly title = signal('');
}
