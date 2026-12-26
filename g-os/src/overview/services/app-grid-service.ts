import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { createTaskScheduler } from 'gnome-extension-framework/ui';
import type { Service } from '../../app/service.ts';
import { prepareAppGrid } from './app-grid-rehearsal.ts';

/** The session, the theme and the list of applications settle first, in ms. */
const SETTLE = 3000;
/** The longest time taken from a frame, in µs. */
const SLICE = 4000;

/**
 * Makes the first opening of the applications, and of their folders, as smooth as the next ones: the Shell found the
 * styles and made the icons of every application during the animation, which froze it for a tenth of a second several
 * times. It is done before, while the overview is closed, a few milliseconds at a time.
 */
export class AppGridService implements Service {
  private scope = new ResourceScope();
  private readonly tasks = createTaskScheduler();
  private prepared = new WeakSet<object>();
  private pass: Generator<void, void> | null = null;

  start(): void {
    const grid = this.grid;
    if (!grid) return;
    this.scope.connect(Main.overview, 'showing', () => this.pause());
    this.scope.connect(Main.overview, 'hidden', () => {
      // Left from the applications, GNOME keeps them shown: the next opening would draw them for nothing.
      if (!Main.overview.visible) grid.hide();
      this.queue();
    });
    this.scope.connect(grid, 'view-loaded', () => this.queue());
    const again = () => {
      this.prepared = new WeakSet();
      this.pause();
      this.queue();
    };
    this.scope.connect(St.ThemeContext.get_for_stage(global.stage), 'changed', again);
    // The size of the icons depends on the screen.
    this.scope.connect(Main.layoutManager, 'monitors-changed', again);
    this.queue();
  }

  stop(): void {
    this.pause();
    this.scope.dispose();
    this.scope = new ResourceScope();
    this.prepared = new WeakSet();
  }

  private get grid(): any {
    return (Main.overview as any)._overview?.controls?.appDisplay;
  }

  private queue(): void {
    this.tasks.timeout('prepare', SETTLE, () => {
      const items: readonly object[] = this.grid._orderedItems ?? [];
      if (this.pass || Main.overview.visible || items.every((item) => this.prepared.has(item))) return;
      this.pass = prepareAppGrid((Main.overview as any)._overview.controls);
      this.work(items);
    });
  }

  /** Works for a slice, then lets the frames and the events go first. */
  private work(items: readonly object[]): void {
    const end = GLib.get_monotonic_time() + SLICE;
    while (GLib.get_monotonic_time() < end) {
      if (!this.pass?.next().done) continue;
      this.pass = null;
      for (const item of items) this.prepared.add(item);
      return;
    }
    this.tasks.idle('prepare', () => this.work(items));
  }

  /** Leaves everything as it was: what is already prepared stays known. */
  private pause(): void {
    this.tasks.cancelAll();
    this.pass?.return();
    this.pass = null;
  }
}
