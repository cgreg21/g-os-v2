import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import type { ResourceScope } from 'gnome-extension-framework/runtime';

/** Whether an actor belongs to a window: pressing one moves the focus, which says enough. */
function inWindow(actor: Clutter.Actor | null): boolean {
  for (let parent = actor; parent; parent = parent.get_parent()) if (parent instanceof Meta.WindowActor) return true;
  return false;
}

/**
 * Calls back when the user turns from a window to something else, until the scope ends. A click on another window moves the
 * focus; a click on the desktop, the bar or the Dock does not, but reaches the stage.
 */
export function onTurnedAway(scope: ResourceScope, window: Meta.Window, away: () => void): void {
  scope.connect(global.display, 'notify::focus-window', () => {
    const focus = global.display.focus_window;
    // Its own dialogs are still the window.
    if (focus && focus !== window && !window.is_ancestor_of_transient(focus)) away();
  });
  // A filter comes before every actor: the desktop icons keep the presses they use for their selection.
  const filter = Clutter.Event.add_filter(global.stage, (event, target) => {
    const type = event.type();
    // The bar can be over the window: what matters is what was pressed, not where. A press in a dialog of the Shell or in
    // the clipboard history is not a turn to something else.
    if ((type === Clutter.EventType.BUTTON_PRESS || type === Clutter.EventType.TOUCH_BEGIN) && !inWindow(target) && Main.modalCount === 0) away();
    return Clutter.EVENT_PROPAGATE;
  });
  scope.add(() => Clutter.Event.remove_filter(filter));
}
