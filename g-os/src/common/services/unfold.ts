import Clutter from 'gi://Clutter';
import { animationsEnabled } from 'gnome-extension-framework/ui';

/** The time and the curve of the menus that the Shell unfolds in a menu. */
const DURATION = 200;
const MODE = Clutter.AnimationMode.EASE_OUT_QUAD;

/** Unfolds a part of a menu that has just been added, or goes on from where it was folding: what is under it slides away. */
export function unfold(actor: Clutter.Actor): void {
  if (!animationsEnabled()) return;
  const start = actor.get_transition('height') ? actor.height : 0;
  actor.remove_transition('height');
  actor.set_height(-1);
  const [, natural] = actor.get_preferred_height(-1);
  actor.clip_to_allocation = true;
  actor.set_height(start);
  (actor as any).ease({ height: natural, duration: DURATION, mode: MODE, onComplete: () => {
    // It follows its content again.
    actor.set_height(-1);
    actor.clip_to_allocation = false;
  } });
}

/** Folds a part of a menu, then calls `done`, which removes it. A part that goes away before never calls it. */
export function fold(actor: Clutter.Actor, done: () => void): void {
  if (!animationsEnabled() || !actor.mapped) {
    done();
    return;
  }
  const start = actor.height;
  actor.remove_transition('height');
  actor.clip_to_allocation = true;
  actor.set_height(start);
  (actor as any).ease({ height: 0, duration: DURATION, mode: MODE, onComplete: done });
}
