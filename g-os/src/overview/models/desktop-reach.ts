export interface Area {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * The part of the wallpaper that a workspace of the overview shows, in the coordinates of its screen: its work area, and
 * from it up to the whole screen as `share` goes from 0 to 1.
 */
export function shownArea(screen: Area, workArea: Area, share: number): Area {
  const from = (inside: number, outside: number) => inside + (outside - inside) * share;
  const x = from(workArea.x - screen.x, 0);
  const y = from(workArea.y - screen.y, 0);
  return {
    x, y,
    width: from(workArea.x - screen.x + workArea.width, screen.width) - x,
    height: from(workArea.y - screen.y + workArea.height, screen.height) - y,
  };
}

/** How much of the widgets and icons of the desktop is seen, from 1 to 0: they are gone halfway to the overview. */
export function itemsShown(opened: number): number {
  return Math.max(0, 1 - 2 * opened);
}

/** The same part, around a card that shows a work area at the size `card`: it goes past the card on the sides of the bars. */
export function aroundCard(shown: Area, screen: Area, workArea: Area, card: { readonly width: number; readonly height: number }): Area {
  const [across, down] = [card.width / workArea.width, card.height / workArea.height];
  return {
    x: (shown.x - (workArea.x - screen.x)) * across, y: (shown.y - (workArea.y - screen.y)) * down,
    width: shown.width * across, height: shown.height * down,
  };
}
