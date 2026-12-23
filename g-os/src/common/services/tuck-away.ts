import type Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

/** Hides a window of g-os that is in no list, without the effect of GNOME: its program goes on. */
export function tuckAway(window: Meta.Window): void {
  Main.wm.skipNextEffect(window.get_compositor_private() as Meta.WindowActor);
  // Mutter only minimizes the windows of the window list.
  window.show_in_window_list();
  window.minimize();
  window.hide_from_window_list();
}
