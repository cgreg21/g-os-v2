import St from 'gi://St';
import Clutter from 'gi://Clutter';
import { disconnect } from 'gnome-extension-framework/runtime';
import { IconShadowEffect } from '../models/icon-shadow-effect.ts';

const EFFECT_NAME = 'g-os-icon-shadow';
const STRENGTH = 0.5;
/** Stops following the size of each shadowed actor. */
const updates = new WeakMap<Clutter.Actor, () => void>();

/** Adds or removes the contour shadow of one icon actor. Calling it again with the same value changes nothing. */
export function setIconShadow(actor: Clutter.Actor | null | undefined, enabled: boolean): void {
  if (!actor) return;
  const existing = actor.get_effect(EFFECT_NAME);
  if (!enabled) {
    if (existing) actor.remove_effect(existing);
    updates.get(actor)?.();
    updates.delete(actor);
    return;
  }
  if (existing) return;
  const effect = new IconShadowEffect();
  effect.set_uniform_value('icon_strength', STRENGTH);
  // The size of an actor without an allocation needs its theme, which it only has on the stage: wait for it.
  const update = () => {
    if (!actor.has_allocation()) return;
    effect.set_uniform_value('icon_width', actor.get_width());
    effect.set_uniform_value('icon_height', actor.get_height());
  };
  update();
  updates.set(actor, disconnect(actor, actor.connect('notify::allocation', update)));
  actor.add_effect_with_name(EFFECT_NAME, effect);
}

/** A container with this style class keeps its icons out of the Dock's icon shadow: it manages their shadows itself. */
export const ICON_SHADOW_SKIP_CLASS = 'g-os-icon-shadow-skip';

/** The St.Icon actors under `root`, `root` included, except in containers marked with `ICON_SHADOW_SKIP_CLASS`. */
export function iconActors(root: Clutter.Actor | null | undefined): St.Icon[] {
  if (!root) return [];
  if (root instanceof St.Icon) return [root];
  if ((root as any).has_style_class_name?.(ICON_SHADOW_SKIP_CLASS)) return [];
  const found: St.Icon[] = [];
  const children = typeof (root as any).get_children === 'function' ? (root as any).get_children() : [];
  for (const child of children) found.push(...iconActors(child));
  return found;
}

/** Applies the contour shadow to the icons under `root`. */
export function setIconShadows(root: Clutter.Actor | null | undefined, enabled: boolean): void {
  for (const icon of iconActors(root)) setIconShadow(icon, enabled);
}
