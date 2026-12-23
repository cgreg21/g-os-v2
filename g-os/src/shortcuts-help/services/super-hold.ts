import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import { ResourceScope } from 'gnome-extension-framework/runtime';
import { createGLibTaskScheduler } from '../../core/services/glib-task-scheduler.ts';

const HOLD = 1000;
/** The part of the hold during which the keyboard and the mouse must have been left alone. */
const QUIET = HOLD - 150;
/** GNOME tells that Super was released a little after the modifiers change. */
const RELEASE = 200;
/** What GNOME listens to in order to open the overview. */
// The types ask for a detail and a function too, which would match nothing here.
const OVERLAY_KEY = { signalId: 'overlay-key' } as any;
const { ModifierType } = Clutter;
const WATCHED = ModifierType.MOD4_MASK | ModifierType.SHIFT_MASK | ModifierType.CONTROL_MASK | ModifierType.MOD1_MASK
  | ModifierType.BUTTON1_MASK | ModifierType.BUTTON2_MASK | ModifierType.BUTTON3_MASK;

/**
 * Tells when Super is held alone, then released. A window that has the keyboard gets the keys itself: only the state of
 * the modifiers can be followed, and the time since the last input tells whether another key was pressed meanwhile.
 */
export class SuperHold {
  private readonly scope = new ResourceScope();
  private readonly tasks = createGLibTaskScheduler();
  private isHeld = false;
  private muted = false;

  constructor(private readonly held: () => boolean, private readonly released: () => void) {
    const keymap = global.stage.context.get_backend().get_default_seat().get_keymap();
    this.scope.connect(keymap, 'state-changed', () => this.sync());
  }

  dispose(): void {
    this.scope.dispose();
    this.tasks.destroy();
    this.release();
    this.unmute();
  }

  private sync(): void {
    const [, , state] = global.get_pointer();
    if ((state & WATCHED) === ModifierType.MOD4_MASK) {
      if (!this.isHeld) this.tasks.timeout('hold', HOLD, () => this.hold());
      return;
    }
    this.tasks.cancel('hold');
    this.release();
  }

  private hold(): void {
    if (global.backend.get_core_idle_monitor().get_idletime() < QUIET) return;
    if (!this.held()) return;
    this.isHeld = true;
    // Releasing Super alone opens the overview: not after the shortcuts were read.
    this.tasks.cancel('unmute');
    this.muted = true;
    GObject.signal_handlers_block_matched(global.display, OVERLAY_KEY);
  }

  private release(): void {
    if (!this.isHeld) return;
    this.isHeld = false;
    this.released();
    this.tasks.timeout('unmute', RELEASE, () => this.unmute());
  }

  private unmute(): void {
    if (!this.muted) return;
    this.muted = false;
    GObject.signal_handlers_unblock_matched(global.display, OVERLAY_KEY);
  }
}
