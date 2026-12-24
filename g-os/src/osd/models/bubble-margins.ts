interface Area { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

/** Where the Dock is: 0 at the bottom, 1 on the left, 2 on the right. */
export interface DockArea extends Area { readonly position: number }

/** The room to leave on each side of a screen, so that a bubble is beside the bar and the Dock and not over them. */
export function bubbleMargins(screen: Area, free: Area, dock: DockArea | null) {
  const right = screen.x + screen.width;
  const bottom = screen.y + screen.height;
  const beside = (position: number, room: number): number => dock?.position === position ? room : 0;
  return {
    margin_top: free.y - screen.y,
    margin_left: Math.max(free.x - screen.x, beside(1, (dock?.x ?? 0) + (dock?.width ?? 0) - screen.x)),
    margin_right: Math.max(right - free.x - free.width, beside(2, right - (dock?.x ?? 0))),
    margin_bottom: Math.max(bottom - free.y - free.height, beside(0, bottom - (dock?.y ?? 0))),
  };
}
