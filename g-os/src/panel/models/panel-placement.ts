/**
 * Space between the top bar and the edges of its monitor. A floating bar is inset by `panel-edge-margin` on every
 * side, as the Dock is; a bar that is not floating is flush with the edges. A floating bar lies flush too while a
 * window is maximized under it (`flush`), as the Dock slides to its edge when a window presses it.
 */
export function panelInset(floating: boolean, margin: number, flush = false): number {
  return floating && !flush ? Math.max(0, margin) : 0;
}

/** Position and width of the bar on its monitor. */
export function panelPlacement(
  screen: { x: number; y: number; width: number },
  floating: boolean,
  margin: number,
  flush = false,
): { x: number; y: number; width: number } {
  const inset = panelInset(floating, margin, flush);
  return { x: screen.x + inset, y: screen.y + inset, width: Math.max(1, screen.width - inset * 2) };
}

/**
 * Space the bar reserves at the top of its monitor, for the work area: its height, plus twice its gap when it floats,
 * so that one gap lies above the bar and one below it, and nothing is placed under it. Flush, it reserves its height.
 */
export function panelReservation(
  screen: { x: number; y: number; width: number },
  panelHeight: number,
  floating: boolean,
  margin: number,
  flush = false,
): { x: number; y: number; width: number; height: number } {
  const inset = panelInset(floating, margin, flush);
  return { x: screen.x, y: screen.y, width: screen.width, height: Math.max(0, panelHeight) + 2 * inset };
}
