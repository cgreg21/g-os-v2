import St from 'gi://St';
import type Clutter from 'gi://Clutter';

/** The shadow of the theme engine: an effect would draw the icon at its size at rest, and pixelate it once magnified. */
const SHADOW_CLASS = 'g-os-icon-shadow';

/** Adds or removes the contour shadow of one icon. Calling it again with the same value changes nothing. */
export function setIconShadow(icon: St.Icon | null | undefined, enabled: boolean): void {
  if (enabled) icon?.add_style_class_name(SHADOW_CLASS);
  else icon?.remove_style_class_name(SHADOW_CLASS);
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
