import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';
import { screensKey } from '../models/window-layouts.ts';
import { connectedScreens, type ConnectedScreen } from './connected-screens.ts';

/** A screen comes and goes a few times while it is plugged in, and GNOME then moves the windows. */
const SETTLE = 2000;

/** Outside the class: locking the screen stops the extension, and a screen may be plugged in meanwhile. */
let last: string | null = null;

/** Tells when the screens in use are no longer the same, whatever their size and their order. */
export class LayoutScreens {
  private readonly scope = new ResourceScope();
  private readonly tasks = createGLibTaskScheduler();

  constructor(private readonly changed: (screens: readonly ConnectedScreen[]) => void) {
    this.scope.connect(Main.layoutManager, 'monitors-changed', () => this.checkSoon());
    this.checkSoon();
  }

  /** Forgets the screens too, unless the extension only stops for the lock screen. */
  dispose(forget: boolean): void {
    this.scope.dispose();
    this.tasks.destroy();
    if (forget) last = null;
  }

  private checkSoon(): void {
    this.tasks.timeout('check', SETTLE, () => this.check());
  }

  private check(): void {
    const screens = connectedScreens();
    if (screens.length === 0) return;
    const key = screensKey(screens);
    const before = last;
    last = key;
    if (before !== null && before !== key) this.changed(screens);
  }
}
