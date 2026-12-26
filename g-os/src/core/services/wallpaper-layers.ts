import type Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

/** The name of the actors that belong to the wallpaper: everything else of the desktop is above them. */
export const WALLPAPER_LAYER = 'g-os-wallpaper-layer';

/** Puts an actor on the desktop, above the wallpaper of a monitor and its layers, and under the rest. */
export function placeOnWallpaper(actor: Clutter.Actor, monitor: number): void {
  const layout = Main.layoutManager as any;
  const desktop: Clutter.Actor = layout._backgroundGroup;
  if (actor.get_parent() !== desktop) desktop.add_child(actor);
  let below: Clutter.Actor | null = layout._bgManagers?.[monitor]?.backgroundActor ?? null;
  if (below?.get_parent() !== desktop) return;
  for (let next = below!.get_next_sibling(); next?.name === WALLPAPER_LAYER; next = next.get_next_sibling()) {
    if (next !== actor) below = next;
  }
  desktop.set_child_above_sibling(actor, below);
}
