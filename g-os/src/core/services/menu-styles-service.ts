import type Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { createTaskScheduler } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';

/** Menus are filled just after they are added, and many come together: wait for this long without a new one, in ms. */
const SETTLE = 1500;
/** The longest time taken from a frame, in µs. */
const SLICE = 4000;

/** The actors shown in a menu, parents first: the style of a parent is part of the ones of its children. */
function shownWidgets(actor: Clutter.Actor, found: St.Widget[] = []): St.Widget[] {
  if (actor instanceof St.Widget) found.push(actor);
  for (const child of actor.get_children()) if (child.visible) shownWidgets(child, found);
  return found;
}

/**
 * Gives a menu the states it has once open: over all the actors of the Shell, and most often focused. Their order counts:
 * the Shell remembers the styles of the same states in another order as other styles.
 */
function setOpenStates(root: St.Widget, focused: boolean): void {
  root.remove_style_pseudo_class('focus');
  root.add_style_pseudo_class('last-child');
  if (focused) root.add_style_pseudo_class('focus');
}

/**
 * Makes the first opening of a menu as fast as the next ones. The Shell compares each actor of a menu with every rule of
 * the theme the first time it is shown, and again for each change of its root, which froze the screen for a quarter of a
 * second with a large theme; then it remembers the result until the theme changes. Here a menu has its last state from
 * its first frame, and its styles are found before, while nothing else happens, a few milliseconds at a time.
 */
export class MenuStylesService implements Service {
  private scope = new ResourceScope();
  private readonly tasks = createTaskScheduler();
  /** The menus of the Shell, and what leaves each of them. */
  private readonly menus = new Map<St.Widget, () => void>();
  private readonly waiting = new Set<St.Widget>();
  private pass: { readonly root: St.Widget; next: number } | null = null;

  start(): void {
    this.scope.connect(Main.uiGroup, 'child-added', (_group: unknown, child: Clutter.Actor) => this.add(child));
    this.scope.connect(Main.uiGroup, 'child-removed', (_group: unknown, child: Clutter.Actor) => this.forget(child as St.Widget));
    this.scope.connect(St.ThemeContext.get_for_stage(global.stage), 'changed', () => this.queue(this.menus.keys()));
    for (const child of Main.uiGroup.get_children()) this.add(child);
  }

  stop(): void {
    this.tasks.cancelAll();
    this.endPass();
    this.waiting.clear();
    for (const root of [...this.menus.keys()]) this.forget(root);
    this.scope.dispose();
    this.scope = new ResourceScope();
  }

  private add(child: Clutter.Actor): void {
    const menu = (child as any)._delegate;
    if (!(menu instanceof PopupMenu.PopupMenu) || this.menus.has(child as St.Widget)) return;
    const root = child as St.Widget;
    // Said before the menu is shown.
    const opened = menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
      if (!open) return undefined;
      if (this.pass?.root === root) this.pass = null;
      setOpenStates(root, global.stage.get_key_focus() === root);
      return undefined;
    });
    const hidden = root.connect('notify::visible', () => {
      if (!root.visible) root.remove_style_pseudo_class('last-child');
    });
    this.menus.set(root, () => {
      menu.disconnect(opened);
      root.disconnect(hidden);
    });
    this.queue([root]);
  }

  private forget(root: St.Widget): void {
    if (this.pass?.root === root) this.endPass();
    this.waiting.delete(root);
    this.menus.get(root)?.();
    this.menus.delete(root);
  }

  private queue(roots: Iterable<St.Widget>): void {
    for (const root of roots) this.waiting.add(root);
    this.tasks.timeout('styles', SETTLE, () => this.work());
  }

  /** Works for a slice, then lets the frames and the events go first. */
  private work(): void {
    const end = GLib.get_monotonic_time() + SLICE;
    while (GLib.get_monotonic_time() < end) {
      if (!this.pass && !this.beginPass()) return;
      this.advance(end);
    }
    this.tasks.idle('styles', () => this.work());
  }

  private beginPass(): boolean {
    for (const root of this.waiting) {
      this.waiting.delete(root);
      // An open menu has its styles already.
      if (root.visible) continue;
      this.pass = { root, next: 0 };
      setOpenStates(root, true);
      return true;
    }
    return false;
  }

  private advance(end: number): void {
    const pass = this.pass!;
    // Read again for each slice: the menu may have been filled again since.
    const widgets = shownWidgets(pass.root);
    for (; pass.next < widgets.length; pass.next++) {
      if (GLib.get_monotonic_time() >= end) return;
      widgets[pass.next].ensure_style();
    }
    this.endPass();
  }

  /** Leaves a closed menu as it was. */
  private endPass(): void {
    const root = this.pass?.root;
    this.pass = null;
    root?.remove_style_pseudo_class('focus');
    root?.remove_style_pseudo_class('last-child');
  }
}
