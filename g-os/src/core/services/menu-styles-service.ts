import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { createTaskScheduler } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';
import { settleChildStyles } from '../../common/services/child-styles.ts';
import { isUserBusy } from '../../common/services/idle-work.ts';
import { onPanelAdded, rehearsalOf, rehearsedPanels, type PanelBuilder } from '../../common/services/menu-rehearsal.ts';

/** Menus are filled just after they are added, and many come together: wait for this long without a new one, in ms. */
const SETTLE = 1500;
/** Time left to what the user does, in ms. */
const RETRY = 500;
/** The longest time taken from a frame, in µs. */
const SLICE = 4000;
/** How long a rehearsal may wait for its data, in ms. */
const REHEARSAL = 3000;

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
 * its first frame, and its styles are found before, while nothing else happens, a few milliseconds at a time. A menu that
 * is only filled when it opens is filled for that time (`menu-rehearsal.ts`).
 */
export class MenuStylesService implements Service {
  private scope = new ResourceScope();
  private readonly tasks = createTaskScheduler();
  /** The menus of the Shell, and what leaves each of them. */
  private readonly menus = new Map<St.Widget, () => void>();
  private readonly waiting = new Set<St.Widget>();
  /** The windows made when they open, whose styles are not known yet. They come after the menus. */
  private readonly panels = new Set<PanelBuilder>();
  /** The closed menus that have a fixed size. */
  private readonly held = new Set<St.Widget>();
  /** The menus whose openings are not followed yet. */
  private readonly unwatched = new Set<St.Widget>();
  private pass: { readonly root: St.Widget; next: number; filled: boolean; empty?: () => void; panel?: boolean } | null = null;

  start(): void {
    this.scope.connect(Main.uiGroup, 'child-added', (_group: unknown, child: Clutter.Actor) => this.add(child));
    this.scope.connect(Main.uiGroup, 'child-removed', (_group: unknown, child: Clutter.Actor) => this.forget(child as St.Widget));
    this.scope.connect(St.ThemeContext.get_for_stage(global.stage), 'changed', () => {
      this.queuePanels(rehearsedPanels());
      this.queue(this.menus.keys());
    });
    for (const child of Main.uiGroup.get_children()) this.add(child);
    onPanelAdded((build) => this.queuePanels([build]));
    this.queuePanels(rehearsedPanels());
  }

  stop(): void {
    onPanelAdded(null);
    this.tasks.cancelAll();
    this.panels.clear();
    this.endPass();
    this.waiting.clear();
    this.unwatched.clear();
    for (const root of [...this.menus.keys()]) this.forget(root);
    this.scope.dispose();
    this.scope = new ResourceScope();
  }

  private add(child: Clutter.Actor): void {
    const menu = (child as any)._delegate;
    if (!(menu instanceof PopupMenu.PopupMenu) || this.menus.has(child as St.Widget)) return;
    const root = child as St.Widget;
    const hidden = root.connect('notify::visible', () => {
      if (root.visible) return;
      root.remove_style_pseudo_class('last-child');
      this.hold(root);
    });
    // Before the menu is shown. Whoever fills it may come first: they measure what is in the menu, not the menu.
    const opening = menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
      if (open) this.release(root);
      return undefined;
    });
    this.menus.set(root, () => {
      root.disconnect(hidden);
      menu.disconnect(opening);
      this.release(root);
    });
    this.unwatched.add(root);
    // Whoever makes a menu fills it at its opening: this comes after, so it follows the menu once all that is connected.
    this.tasks.idle('watch', () => this.watchOpenings());
    this.queue([root]);
  }

  private watchOpenings(): void {
    for (const root of this.unwatched) {
      const menu = (root as any)._delegate as PopupMenu.PopupMenu;
      // Said before the menu is shown.
      const opened = menu.connect('open-state-changed', (_menu: unknown, open: boolean) => {
        if (!open) return undefined;
        if (this.pass?.root === root) this.pass = null;
        settleChildStyles(root);
        setOpenStates(root, global.stage.get_key_focus() === root);
        return undefined;
      });
      const release = this.menus.get(root)!;
      this.menus.set(root, () => {
        menu.disconnect(opened);
        release();
      });
    }
    this.unwatched.clear();
  }

  private forget(root: St.Widget): void {
    if (this.pass?.root === root) this.endPass();
    this.waiting.delete(root);
    this.unwatched.delete(root);
    this.menus.get(root)?.();
    this.menus.delete(root);
  }

  private queue(roots: Iterable<St.Widget>): void {
    for (const root of roots) this.waiting.add(root);
    this.tasks.timeout('styles', SETTLE, () => this.work());
  }

  private queuePanels(builders: Iterable<PanelBuilder>): void {
    for (const build of builders) this.panels.add(build);
    this.queue([]);
  }

  /** Works for a slice, then lets the frames and the events go first. */
  private work(): void {
    // What moves comes first: some menus are filled all at once.
    if (isUserBusy()) {
      this.tasks.timeout('styles', RETRY, () => this.work());
      return;
    }
    const end = GLib.get_monotonic_time() + SLICE;
    while (GLib.get_monotonic_time() < end) {
      if (!this.pass && !this.beginPass()) return;
      // The rehearsal goes on with the work once the menu is filled.
      if (!this.pass!.filled) return;
      this.advance(end);
    }
    this.tasks.idle('styles', () => this.work());
  }

  private beginPass(): boolean {
    for (const root of this.waiting) {
      this.waiting.delete(root);
      // An open menu has its styles already.
      if (root.visible) continue;
      const pass: NonNullable<typeof this.pass> = this.pass = { root, next: 0, filled: false };
      this.hold(root);
      const filled = () => {
        this.tasks.cancel('rehearsal');
        if (this.pass !== pass || pass.filled) return;
        pass.filled = true;
        settleChildStyles(root);
        setOpenStates(root, true);
        this.tasks.idle('styles', () => this.work());
      };
      const rehearse = rehearsalOf((root as any)._delegate);
      if (!rehearse) filled();
      else {
        this.tasks.timeout('rehearsal', REHEARSAL, filled);
        pass.empty = rehearse(filled);
      }
      return true;
    }
    for (const build of this.panels) {
      this.panels.delete(build);
      if (!rehearsedPanels().has(build)) continue;
      const root = build();
      settleChildStyles(root);
      const layer = new Clutter.Actor({ visible: false, width: 1, height: 1 });
      layer.add_child(root);
      Main.uiGroup.add_child(layer);
      this.pass = { root, next: 0, filled: true, empty: () => layer.destroy(), panel: true };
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
    if (!pass.panel && this.held.has(pass.root)) {
      // Its texts are laid out now rather than at its opening.
      this.release(pass.root);
      pass.root.get_preferred_size();
      this.hold(pass.root);
    }
    this.endPass();
  }

  /**
   * Gives a closed menu a fixed size: the Shell measures a closed menu again, with all the styles that takes, each time
   * something changes in it.
   */
  private hold(root: St.Widget): void {
    if (this.held.has(root) || root.natural_width_set || root.natural_height_set || root.min_width_set || root.min_height_set) return;
    this.held.add(root);
    root.set_size(1, 1);
  }

  private release(root: St.Widget): void {
    if (this.held.delete(root)) root.set_size(-1, -1);
  }

  /** Leaves a closed menu as it was. */
  private endPass(): void {
    const { root, empty, panel } = this.pass ?? {};
    this.pass = null;
    empty?.();
    if (panel) return;
    root?.remove_style_pseudo_class('focus');
    root?.remove_style_pseudo_class('last-child');
  }
}
