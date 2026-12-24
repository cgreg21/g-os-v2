import St from 'gi://St';
import Clutter from 'gi://Clutter';

/** Durations in milliseconds: a surface appears a little slower than it leaves, as on macOS. */
const APPEAR_MS = 220;
const DISAPPEAR_MS = 160;
/** A widget that moves or resizes settles over this long, with a soft ease-out. */
const MORPH_MS = 260;
/** Feedback when an item is added: a quick dip and rebound. */
const PULSE_MS = 180;
/** Content swapped in place (a filter, a page) fades in over this long. */
const FADE_MS = 160;
/** Between two items that appear in turn. */
const TURN_MS = 45;
/** A surface starts slightly smaller and transparent, and settles at its own size. */
const START_SCALE = 0.96;

/** Honours the system setting that turns animations off (accessibility, reduced motion). */
function animated(): boolean {
  return St.Settings.get().enable_animations;
}

/** Fades and scales a surface in. Call it once the actor is in the stage. */
export function appear(actor: Clutter.Actor): void {
  actor.remove_all_transitions();
  actor.set_pivot_point(0.5, 0.5);
  if (!animated()) {
    actor.opacity = 255;
    actor.set_scale(1, 1);
    return;
  }
  actor.opacity = 0;
  actor.set_scale(START_SCALE, START_SCALE);
  actor.ease({
    opacity: 255,
    scaleX: 1,
    scaleY: 1,
    duration: APPEAR_MS,
    mode: Clutter.AnimationMode.EASE_OUT_QUAD,
  });
}

/**
 * Fades and scales a surface out, then calls `done` (remove and destroy the actor there). The actor must stay
 * in the stage until `done`, or its transition does not run.
 */
export function disappear(actor: Clutter.Actor, done: () => void): void {
  actor.remove_all_transitions();
  if (!animated() || !actor.get_stage()) {
    done();
    return;
  }
  actor.set_pivot_point(0.5, 0.5);
  actor.ease({
    opacity: 0,
    scaleX: START_SCALE,
    scaleY: START_SCALE,
    duration: DISAPPEAR_MS,
    mode: Clutter.AnimationMode.EASE_IN_QUAD,
    onComplete: done,
  });
}

/** A rectangle in the coordinates of the actor's parent. */
export interface Frame {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Stops a glide in progress, where it is, so the actor can be placed by hand. Only the position and size
 * transitions are stopped: a fade or a scale still running (an appearance) keeps going, and finishes.
 */
export function settle(actor: Clutter.Actor): void {
  for (const name of ['x', 'y', 'width', 'height']) actor.remove_transition(name);
}

/**
 * Moves and resizes an actor to `frame` with a soft ease-out, so a widget that changes size (after a resize, a
 * snap or a screen change) glides to its place instead of jumping. Without animations it sets the frame at once.
 */
export function morph(actor: Clutter.Actor, frame: Frame): void {
  settle(actor);
  if (!animated() || !actor.get_stage()) {
    actor.set_position(frame.x, frame.y);
    actor.set_size(frame.width, frame.height);
    return;
  }
  actor.ease({
    x: frame.x,
    y: frame.y,
    width: frame.width,
    height: frame.height,
    duration: MORPH_MS,
    mode: Clutter.AnimationMode.EASE_OUT_CUBIC,
  });
}

/** Fades an actor in where it is, for content that was swapped (a filter or a page): no blank frame, no jump. */
export function fadeIn(actor: Clutter.Actor): void {
  actor.remove_all_transitions();
  if (!animated() || !actor.get_stage()) {
    actor.opacity = 255;
    return;
  }
  actor.opacity = 0;
  actor.ease({
    opacity: 255,
    duration: FADE_MS,
    mode: Clutter.AnimationMode.EASE_OUT_QUAD,
  });
}

/**
 * Fades actors in one after the other, in the order given; the first waits for `delay`. They must go away together.
 * The turns count from the next frame: loading the icons of a list can take longer than all of them.
 */
export function appearInTurn(actors: readonly Clutter.Actor[], delay = 0): void {
  const [first] = actors;
  if (!first || !animated()) return;
  for (const actor of actors) actor.opacity = 0;
  const stop = () => {
    global.stage.disconnect(painted);
    first.disconnect(gone);
  };
  const painted = global.stage.connect('after-paint', () => {
    stop();
    actors.forEach((actor, index) =>
      actor.ease({ opacity: 255, delay: delay + index * TURN_MS, duration: APPEAR_MS, mode: Clutter.AnimationMode.EASE_OUT_QUAD }));
  });
  const gone = first.connect('destroy', stop);
}

/** A short press-and-release on an actor, to confirm an action such as adding a widget. */
export function pulse(actor: Clutter.Actor): void {
  if (!animated() || !actor.get_stage()) return;
  actor.set_pivot_point(0.5, 0.5);
  actor.ease({
    scaleX: 0.96,
    scaleY: 0.96,
    duration: PULSE_MS / 2,
    mode: Clutter.AnimationMode.EASE_OUT_QUAD,
    onComplete: () => {
      actor.ease({
        scaleX: 1,
        scaleY: 1,
        duration: PULSE_MS / 2,
        mode: Clutter.AnimationMode.EASE_OUT_QUAD,
      });
    },
  });
}

/** Whether an actor is leaving: its fade out is running, and it hides when that ends. */
const leaving = new WeakSet<Clutter.Actor>();

/**
 * Shows an actor with a fade and a small scale-up. Calling it on an actor that is already shown (a pointer that
 * moves over a tooltip) does nothing, and calling it during a fade out brings the actor back where it is.
 */
export function reveal(actor: Clutter.Actor): void {
  if (actor.visible && !leaving.has(actor)) return;
  leaving.delete(actor);
  actor.show();
  appear(actor);
}

/**
 * Hides an actor with a fade and a small scale-down, then hides it for good. Calling it on a hidden actor, or while
 * it already fades out, does nothing: a tooltip is never hidden twice, so it does not blink.
 */
export function conceal(actor: Clutter.Actor): void {
  if (!actor.visible || leaving.has(actor)) return;
  if (!animated() || !actor.get_stage()) {
    actor.hide();
    return;
  }
  leaving.add(actor);
  disappear(actor, () => {
    if (!leaving.has(actor)) return;
    leaving.delete(actor);
    actor.hide();
  });
}
