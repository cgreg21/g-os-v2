import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import { screensKey } from '../models/window-layouts.ts';
import { connectedScreens, type ConnectedScreen } from './connected-screens.ts';

/** A screen comes and goes a few times while it is plugged in, and GNOME then moves the windows. */
const SETTLE = 2000;

/** Outside the class: locking the screen stops the extension, and a screen may be plugged in meanwhile. */
let last: string | null = null;
/** Whether the screens the session started with were told. */
let started = false;

/**
 * GNOME keeps this file for the first minute of the session. Its own `_startingUp` is too short: on a busy computer,
 * the extensions are only turned on once it is over.
 */
const sessionStarts = (): boolean =>
  GLib.file_test(GLib.build_filenamev([GLib.get_user_runtime_dir(), 'gnome-shell-disable-extensions']), GLib.FileTest.EXISTS);

/** Tells which screens are in use when the session starts, then when they are no longer the same, whatever their size and their order. */
export class LayoutScreens {
  private readonly scope = new ResourceScope();
  private readonly tasks = createGLibTaskScheduler();

  /** Whether the session is starting: not when the extension is only turned on again. */
  private readonly starting = !started && sessionStarts();

  constructor(private readonly changed: (screens: readonly ConnectedScreen[], starting: boolean) => void) {
    this.scope.connect(Main.layoutManager, 'monitors-changed', () => this.checkSoon());
    this.scope.connect(Main.layoutManager, 'startup-complete', () => this.checkSoon());
    this.checkSoon();
  }

  /** Forgets the screens too, unless the extension only stops for the lock screen. */
  dispose(forget: boolean): void {
    this.scope.dispose();
    this.tasks.destroy();
    if (forget) last = null;
  }

  private checkSoon(): void {
    // Its opening animation is not over: `startup-complete` follows.
    if ((Main.layoutManager as any)._startingUp) return;
    this.tasks.timeout('check', SETTLE, () => this.check());
  }

  private check(): void {
    const screens = connectedScreens();
    if (screens.length === 0) return;
    const key = screensKey(screens);
    const starting = this.starting && !started;
    const before = last;
    started = true;
    last = key;
    if (starting || (before !== null && before !== key)) this.changed(screens, starting);
  }
}
