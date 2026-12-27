import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { takePicture } from '../../core/services/screen-picture.ts';
import { WALLPAPER_LAYER } from '../../core/services/wallpaper-layers.ts';

/** How long the widgets and the icons take to come back, in ms. */
const RETURN = 220;

const desktopGroup = (): Clutter.Actor => (Main.layoutManager as any)._backgroundGroup;
const wallpapers = (): any[] => (Main.layoutManager as any)._bgManagers ?? [];

/** Pictures of the desktop of each screen: its wallpaper with the widgets and the icons, but no window and no bar. */
export function takeDesktops(): Clutter.Content[] | null {
  const desktop = desktopGroup();
  const windows = global.window_group;
  if (!windows.visible || !hasItems(desktop)) return null;
  // An empty clip hides an actor for one painting only: its opacity may be moving.
  const hidden = [...Main.uiGroup.get_children().filter((actor) => actor !== windows), ...windows.get_children().filter((actor) => actor !== desktop)]
    .filter((actor) => actor.visible)
    .map((actor) => ({ actor, clip: actor.has_clip ? actor.get_clip() : null }));
  try {
    for (const { actor } of hidden) actor.set_clip(0, 0, 0, 0);
    const pictures = Main.layoutManager.monitors.map((_monitor, index) => takePicture(index));
    return pictures.every((picture) => picture !== null) ? pictures : null;
  } finally {
    for (const { actor, clip } of hidden) {
      if (clip) actor.set_clip(...clip as [number, number, number, number]);
      else actor.remove_clip();
    }
  }
}

/**
 * The desktop has just come back: its widgets and icons appear from under a wallpaper that fades. They are the real ones, as
 * they are now. Returns what ends it at once.
 */
export function revealItems(): () => void {
  const desktop = desktopGroup();
  if (!hasItems(desktop)) return () => {};
  const veils = wallpapers().filter((manager) => manager.backgroundActor).map(({ _monitorIndex: monitor, backgroundActor: { content, x, y } }) => {
    const veil = new Meta.BackgroundActor({ meta_display: global.display, monitor });
    (veil.content as Meta.BackgroundContent).set_background(content.background);
    veil.set_position(x, y);
    desktop.add_child(veil);
    (veil as any).ease({ opacity: 0, duration: RETURN, mode: Clutter.AnimationMode.EASE_OUT_QUAD, onStopped: () => {
      veils.delete(veil);
      veil.destroy();
    } });
    return veil;
  }).reduce((all, veil) => all.add(veil), new Set<Clutter.Actor>());
  return () => { for (const veil of veils) veil.remove_all_transitions(); };
}

/** Whether there is anything on the wallpaper. */
function hasItems(desktop: Clutter.Actor): boolean {
  const drawn = new Set(wallpapers().flatMap((manager) => [manager.backgroundActor, manager._newBackgroundActor]));
  return desktop.get_children().some((actor) => actor.visible && actor.name !== WALLPAPER_LAYER && !drawn.has(actor));
}
