import Clutter from 'gi://Clutter';
import { animationsEnabled } from 'gnome-extension-framework/ui';

const DURATION = 220;

/** Shows an actor that has just been moved going from its former place, `x` and `y` away, to the new one. */
export function slideFrom(actor: Clutter.Actor, x: number, y: number): void {
  const [left, top] = [actor.translation_x + x, actor.translation_y + y];
  actor.remove_transition('translation-x');
  actor.remove_transition('translation-y');
  const moving = animationsEnabled() && (left !== 0 || top !== 0);
  actor.translation_x = moving ? left : 0;
  actor.translation_y = moving ? top : 0;
  if (!moving) return;
  (actor as any).ease({
    translation_x: 0, translation_y: 0, duration: DURATION, mode: Clutter.AnimationMode.EASE_OUT_CUBIC,
    // A change of screen stops every animation where it is: the actor would stay away from its place.
    onStopped: (finished: boolean) => { if (!finished) actor.set_translation(0, 0, actor.translation_z); },
  });
}
