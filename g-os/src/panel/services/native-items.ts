import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { getActorParent, removeActorFromParent } from 'gnome-extension-framework/ui';
import { attachLayoutItem, applyLayout } from './layout.ts';
import type { PanelBar } from './panel-bar.ts';

/** Indicators of the Shell panel moved into the bar of the primary monitor: [layout id, statusArea role]. */
export const NATIVE_ITEMS = [
  ['accessibility', 'a11y'],
  ['keyboard', 'keyboard'],
  ['dwell-click', 'dwellClick'],
  ['screen-recording', 'screenRecording'],
  ['screen-sharing', 'screenSharing'],
] as const;

/**
 * Takes the Shell indicators of the session mode into the bar. Quick Settings stays in the hidden Shell panel:
 * the status menus of the bar replace it, and still read its toggles.
 */
export function adoptNativeItems(bar: PanelBar): void {
  bar.nativeItems = new Map();
  if (!bar.screen.primary || Main.sessionMode.currentMode !== 'user') return;
  const statusArea = Main.panel.statusArea as Record<string, any>;
  const sessionPanel = Main.sessionMode.panel as any;
  const roles = new Set<string>([...(sessionPanel.left ?? []), ...(sessionPanel.center ?? []), ...(sessionPanel.right ?? [])]);
  for (const [id, role] of NATIVE_ITEMS) {
    if (!roles.has(role)) continue;
    const indicator = statusArea[role];
    const actor = indicator?.container ?? indicator;
    const parent = getActorParent(actor) as Clutter.Actor | null;
    if (!actor || !parent) continue;
    const index = parent.get_children().indexOf(actor as Clutter.Actor);
    if (index < 0 || !removeActorFromParent(actor, parent)) continue;
    bar.nativeItems.set(id, { actor, parent, index });
    bar.panel.add_child(actor);
  }
}

export function restoreNativeItems(bar: PanelBar): void {
  for (const { actor, parent, index } of bar.nativeItems?.values() ?? []) {
    const current = getActorParent(actor);
    if (current && current !== parent) removeActorFromParent(actor, current);
    if (!getActorParent(actor)) {
      try {
        parent.insert_child_at_index(actor, Math.min(index, parent.get_n_children()));
      } catch {
        // GNOME Shell may have disposed an indicator during a session transition.
      }
    }
  }
  bar.nativeItems?.clear();
}

/** After a session mode change (lock screen, back to the session): takes the indicators again. */
export function syncNativeItems(bar: PanelBar): void {
  restoreNativeItems(bar);
  adoptNativeItems(bar);
  if (!bar.zones) return;
  for (const [id] of NATIVE_ITEMS) bar.items.delete(id);
  for (const [id, state] of bar.nativeItems) {
    bar.items.set(id, state.actor);
    // An indicator that appears with the new session mode must be movable too.
    attachLayoutItem(bar, id, state.actor);
  }
  applyLayout(bar);
}
