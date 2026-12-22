export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The frame of the drop-down terminal: two thirds of the screen wide, half as high, centred at the top of the free area. */
export function dropTerminalFrame(monitor: Rect, workArea: Rect): Rect {
  const width = Math.round(monitor.width * 2 / 3);
  return {
    x: monitor.x + Math.round((monitor.width - width) / 2),
    y: workArea.y,
    width,
    height: Math.min(Math.round(monitor.height / 2), workArea.height),
  };
}
