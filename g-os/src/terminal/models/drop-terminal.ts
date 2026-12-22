export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The frame of the drop-down terminal: two thirds of the screen wide, half as high, centred against its top edge. */
export function dropTerminalFrame(monitor: Rect, workArea: Rect): Rect {
  const width = Math.round(monitor.width * 2 / 3);
  return {
    x: monitor.x + Math.round((monitor.width - width) / 2),
    y: monitor.y,
    width,
    height: Math.min(Math.round(monitor.height / 2), workArea.y + workArea.height - monitor.y),
  };
}

/** The height the bar covers at the top of the terminal, which is behind it: its text starts below. */
export function barInset(monitor: Rect, workArea: Rect): number {
  return Math.max(0, workArea.y - monitor.y);
}
