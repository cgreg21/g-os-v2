import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import type St from 'gi://St';
import type { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { effect, ResourceScope } from 'gnome-extension-framework/runtime';
import { mountShellView } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';
import { onTurnedAway } from '../../common/services/turned-away.ts';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import type { SettingsService } from '../../core/services/settings-service.ts';
import { ShelfTab } from '../components/shelf-tab.ts';
import { atEdge, isOver, RIGHT, shelfFrame } from '../models/shelf-place.ts';
import { ShelfWindow } from './shelf-window.ts';

const ENABLED = 'shelf-enabled';
const SIDE = 'shelf-side';
const BINDING = 'shelf';
/** How often the pointer is looked at while something is dragged or the shelf is out, in ms. Nothing runs otherwise. */
const TICK = 80;
/** The looks at the edge before the shelf comes, so that a drag that only passes by does not open it. */
const STAY = 3;
/** The looks away from the shelf before it goes. */
const LEAVE = 12;

/** Outside the service: locking the screen stops the extension, but must not empty the shelf. */
let shelf: ShelfWindow | null = null;

/**
 * A shelf at the side of the screen: something dragged to the edge can wait there, and be taken back in another window or
 * another workspace. A handle stays at the edge while it holds something.
 */
export class ShelfService implements Service {
  private readonly scope = new ResourceScope();
  private readonly tasks = createGLibTaskScheduler();
  /** What runs only while the option is on. */
  private active = new ResourceScope();
  /** What follows the shelf while its program runs. */
  private following = new ResourceScope();
  private away = new ResourceScope();
  private dragging = false;
  /** Whether the pointer has been over the shelf since it is out: it can then leave it. */
  private entered = false;
  private atEdge = 0;
  private left = 0;

  constructor(private readonly extension: Extension, private readonly settings: SettingsService) {}

  start(): void {
    this.settings.watch([ENABLED, SIDE], () => this.sync(), this.scope);
    this.sync();
  }

  stop(): void {
    this.scope.dispose();
    this.release();
    this.tasks.destroy();
    if (Main.sessionMode.currentMode === 'unlock-dialog') shelf?.hide();
    else this.end();
  }

  private release(): void {
    this.active.dispose();
    this.following.dispose();
    this.away.dispose();
    this.tasks.cancelAll();
    this.dragging = false;
  }

  private end(): void {
    const ended = shelf;
    shelf = null;
    ended?.end();
  }

  private sync(): void {
    this.release();
    const active = this.active = new ResourceScope();
    if (!this.settings.bool(ENABLED)) return this.end();
    Main.wm.addKeybinding(BINDING, this.settings.settings, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, Shell.ActionMode.NORMAL, () => this.toggle());
    active.add(() => Main.wm.removeKeybinding(BINDING));
    active.connect(global.display, 'window-created', (_display: unknown, window: unknown) => shelf?.adopt(window as Meta.Window));
    // An application that starts a drag owns this selection until it ends.
    active.connect(global.display.get_selection(), 'owner-changed', (_selection: unknown, type: unknown, owner: unknown) => {
      if (type === Meta.SelectionType.SELECTION_DND) this.dragged(owner !== null);
    });
    if (shelf) this.follow(shelf);
  }

  private dragged(dragging: boolean): void {
    this.dragging = dragging;
    this.atEdge = 0;
    this.left = 0;
    if (dragging) this.look();
  }

  /** Looks at the pointer: a drag that stays at the edge brings the shelf, and a pointer that leaves it puts it away. */
  private look(): void {
    const [x, y] = global.get_pointer();
    const frame = shelf?.frame.get();
    if (frame) {
      const over = isOver(frame, x, y);
      this.entered ||= over;
      this.left = over || !this.entered && !this.dragging ? 0 : this.left + 1;
      if (this.left > LEAVE) shelf?.hide();
    } else if (this.dragging && !Main.overview.visible) {
      this.atEdge = atEdge(Main.layoutManager.currentMonitor!, this.settings.int(SIDE), x) ? this.atEdge + 1 : 0;
      if (this.atEdge >= STAY) this.show(y);
    }
    if (this.dragging || shelf?.frame.get()) this.tasks.timeout('look', TICK, () => this.look());
  }

  private toggle(): void {
    if (shelf?.frame.get()) shelf.hide();
    else {
      this.show(global.get_pointer()[1]);
      // Already there, it takes the keyboard: Escape puts it away.
      shelf?.window?.activate(global.get_current_time());
    }
  }

  private show(y: number): void {
    const monitor = Main.layoutManager.currentMonitor!;
    const frame = shelfFrame(Main.layoutManager.getWorkAreaForMonitor(monitor.index), this.settings.int(SIDE), y);
    this.entered = false;
    this.left = 0;
    this.atEdge = 0;
    try {
      if (!shelf) {
        const started: ShelfWindow = shelf = new ShelfWindow(`${this.extension.path}/shelf-window.js`, frame, (error) => {
          // A shelf closed by g-os is no longer the current one, and is not a failure.
          if (shelf !== started) return;
          shelf = null;
          if (error) this.fail(error);
        });
        this.follow(started);
      }
      shelf.show(frame);
      this.look();
    } catch (error) {
      this.fail(error);
    }
  }

  private fail(error: unknown): void {
    // Not again before the next drag.
    this.atEdge = -Infinity;
    console.error('g-os: shelf:', error);
    Main.notify('Étagère', 'L’étagère n’a pas pu s’ouvrir. Elle a besoin de gjs et de GTK 4.');
  }

  /** Shows the handle while the shelf is hidden and holds something, and puts the shelf away when the user turns to something else. */
  private follow(current: ShelfWindow): void {
    this.following.dispose();
    const following = this.following = new ResourceScope();
    let tab: { destroy(): void } | null = null;
    let last = 0;
    following.add(effect(() => {
      const [count, frame] = [current.count.get(), current.frame.get()];
      // Emptied by a drag, it has nothing left to show.
      if (count === 0 && last > 0 && frame) this.tasks.idle('empty', () => current.hide());
      last = count;
      tab?.destroy();
      tab = count > 0 && !frame ? this.showTab(count) : null;
    }));
    following.add(() => tab?.destroy());
    following.add(effect(() => {
      const shown = current.frame.get() !== null;
      this.away.dispose();
      this.away = new ResourceScope();
      if (shown && current.window) onTurnedAway(this.away, current.window, () => {
        if (!this.dragging) current.hide();
      });
    }));
  }

  private showTab(count: number): { destroy(): void } {
    const right = this.settings.int(SIDE) === RIGHT;
    const view = mountShellView(ShelfTab, { count, right });
    const tab = view.view.node as St.Button;
    Main.layoutManager.addTopChrome(tab, { trackFullscreen: true });
    const area = Main.layoutManager.getWorkAreaForMonitor(Main.layoutManager.primaryIndex);
    const [, width] = tab.get_preferred_width(-1);
    const [, height] = tab.get_preferred_height(-1);
    tab.set_position(right ? area.x + area.width - width : area.x, Math.round(area.y + (area.height - height) / 2));
    view.instance.opened.subscribe(() => this.show(tab.y + height / 2));
    return tab;
  }
}
