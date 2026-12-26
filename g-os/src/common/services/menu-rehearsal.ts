import type St from 'gi://St';
import type * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

/**
 * Fills a closed menu as its opening does, calls `ready` once it is filled, and gives back what empties it. That must
 * leave the menu alone when it was opened meanwhile.
 */
export type Rehearsal = (ready: () => void) => () => void;

const rehearsals = new WeakMap<PopupMenu.PopupMenu, Rehearsal>();

/** For a menu that is only filled when it opens: `MenuStylesService` can then find its styles before the first opening. */
export function rehearseMenu(menu: PopupMenu.PopupMenu, rehearsal: Rehearsal): void {
  rehearsals.set(menu, rehearsal);
}

export function rehearsalOf(menu: PopupMenu.PopupMenu): Rehearsal | undefined {
  return rehearsals.get(menu);
}

/** Makes the panel of a window as its opening does, on the screen in use. It is destroyed once its styles are known. */
export type PanelBuilder = () => St.Widget;

const panels = new Set<PanelBuilder>();
let added: ((build: PanelBuilder) => void) | null = null;

/** For a window that is made when it opens (the shortcuts, the gallery of the widgets). Gives back what forgets it. */
export function rehearsePanel(build: PanelBuilder): () => void {
  panels.add(build);
  added?.(build);
  return () => panels.delete(build);
}

export function rehearsedPanels(): ReadonlySet<PanelBuilder> {
  return panels;
}

/** Follows the windows that come later. */
export function onPanelAdded(callback: ((build: PanelBuilder) => void) | null): void {
  added = callback;
}
